export const SAFE_REFRESH_REQUEST = "posa:request-safe-refresh";
export const SAFE_REFRESH_PREPARE = "posa:prepare-safe-refresh";
export interface RefreshPreparation {
	hasCart: boolean;
	reasons: string[];
}
export interface RefreshRequest {
	destination?: "desk";
	action?: () => unknown;
	update?: boolean;
	onCancel?: () => void;
}

export class SafeRefreshSyncBusy extends Error {}

/** Only the mounted ERP dialog may accept a refresh request. Never bypass it. */
export function requestSafeRefresh(request: RefreshRequest = {}) {
	return !window.dispatchEvent(
		new CustomEvent(SAFE_REFRESH_REQUEST, {
			detail: request,
			cancelable: true,
		}),
	);
}

export function flushCartForRefresh() {
	const detail: RefreshPreparation = { hasCart: false, reasons: [] };
	if (
		!window.dispatchEvent(
			new CustomEvent(SAFE_REFRESH_PREPARE, { detail, cancelable: true }),
		)
	)
		throw new Error(
			detail.reasons.join("\n") ||
				"The current cart could not be saved. Refresh was cancelled.",
		);
	return detail;
}

export async function prepareSafeRefresh(
	isBusy: () => boolean,
	isSyncRunning?: () => boolean,
) {
	if (isBusy())
		throw new Error("Finish the current operation before refreshing.");
	const cart = flushCartForRefresh();
	const { db, flushPersistQueue, getLocalRecoveryJournalCounts } =
		await import("../../offline/db");
	const { ensureOfflineQueueReady, SYNCING_LEASE_MS } = await import(
		"../../offline/writeQueue"
	);
	const { getPendingInvoiceRecoveryCount } = await import(
		"../../offline/invoiceRecovery"
	);
	const { useSyncCoordinator } = await import(
		"../../offline/sync/useSyncCoordinator"
	);
	const hasActiveSync = isSyncRunning ?? (() => useSyncCoordinator().hasActiveRuns());
	await ensureOfflineQueueReady();
	await flushPersistQueue();
	const [writes, outbox, syncStates, pendingInvoices] = await Promise.all([
		db.table("write_queue").toArray(),
		db.table("invoice_outbox").toArray(),
		db.table("sync_state").toArray(),
		getPendingInvoiceRecoveryCount(),
	]);
	const activeLease = (row: any, resourceSnapshot = false) => {
		if (row.status !== "syncing") return false;
		const started = [row.last_attempt_at, row.lastAttemptAt, row.value?.lastAttemptAt, row.updated_at]
			.map((timestamp) => Date.parse(timestamp || ""))
			.find(Number.isFinite);
		// Match durable delivery's five-minute lease. A crashed, expired worker
		// must not permanently prevent an offline terminal from refreshing.
		// Resource snapshots are progress metadata; legacy rows without a valid
		// timestamp are not evidence of a live run. Keep delivery claims conservative.
		return started === undefined ? !resourceSnapshot : Date.now() - started < SYNCING_LEASE_MS;
	};
	if (isBusy()) throw new Error("Finish the current operation before refreshing.");
	if (writes.some((row) => activeLease(row)) || outbox.some((row) => activeLease(row))) {
		throw new SafeRefreshSyncBusy("Transaction sync is running. Safe Refresh will check again automatically.");
	}
	if (hasActiveSync() || syncStates.some((row) => activeLease(row, true))) {
		throw new SafeRefreshSyncBusy("Background data sync is running. Safe Refresh will check again automatically.");
	}
	const latestCart = flushCartForRefresh();
	await flushPersistQueue();
	if (isBusy())
		throw new Error(
			"A POS operation started during refresh checks. Wait and retry.",
		);
	if (hasActiveSync()) {
		throw new SafeRefreshSyncBusy("Background data sync is running. Safe Refresh will check again automatically.");
	}
	return {
		...getLocalRecoveryJournalCounts(),
		hasCart: cart.hasCart || latestCart.hasCart,
		pendingInvoices,
		pendingOtherWrites: writes.filter(
			(row) => row.entity_type !== "invoice" && row.status !== "synced",
		).length,
	};
}
