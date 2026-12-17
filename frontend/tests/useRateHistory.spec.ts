import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";
import { useLastInvoiceRate } from "../src/posapp/composables/pos/items/useLastInvoiceRate";
import { useLastBuyingRate } from "../src/posapp/composables/pos/items/useLastBuyingRate";

const offline = vi.hoisted(() => ({ value: false }));
vi.mock("../src/offline/index", () => ({ isOffline: () => offline.value }));
const scopes: ReturnType<typeof effectScope>[] = [];
const setup = (kind: "sale" | "purchase") => {
	const company = ref("Company A"),
		party = ref("Party A"),
		enabled = ref(true);
	const scope = effectScope();
	scopes.push(scope);
	const context = {
		pos_profile: () => ({ company: company.value }),
		displayedItems: () => [{ item_code: "ITEM" }],
	};
	const history = scope.run(() =>
		kind === "sale"
			? (() => {
					const h = useLastInvoiceRate({
						...context,
						customer: party,
						show_last_invoice_rate: enabled,
					});
					return {
						fetch: () => h.fetchLastInvoiceRates(["ITEM"]),
						get: () => h.getLastInvoiceRate({ item_code: "ITEM" }),
						clear: h.clearLastInvoiceRateCache,
					};
				})()
			: (() => {
					const h = useLastBuyingRate({
						...context,
						supplier: party,
						show_last_buying_rate: enabled,
					});
					return {
						fetch: h.fetchLastBuyingRates,
						get: () => h.getLastBuyingRate({ item_code: "ITEM" }),
						clear: h.clearLastBuyingRateCache,
					};
				})(),
	)!;
	return { ...history, company, party, enabled };
};
const response = (kind: string, rate: number) => ({
	message:
		kind === "sale"
			? [{ item_code: "ITEM", rate, currency: "OMR", uom: "Pair" }]
			: { ITEM: { rate, currency: "OMR", uom: "Pair" } },
});
let call: ReturnType<typeof vi.fn>;
beforeEach(() => {
	vi.useFakeTimers();
	offline.value = false;
	call = vi.fn();
	vi.stubGlobal("frappe", { call });
});
afterEach(() => {
	scopes.splice(0).forEach((scope) => scope.stop());
	vi.useRealTimers();
	vi.unstubAllGlobals();
});
describe.each(["sale", "purchase"] as const)("%s history", (kind) => {
	it("isolates company and customer/supplier caches", async () => {
		call.mockResolvedValueOnce(response(kind, 10))
			.mockResolvedValueOnce(response(kind, 20))
			.mockResolvedValueOnce(response(kind, 30));
		const h = setup(kind);
		await h.fetch();
		expect(h.get()?.rate).toBe(10);
		h.company.value = "Company B";
		expect(h.get()).toBeNull();
		await h.fetch();
		expect(h.get()?.rate).toBe(20);
		expect(call.mock.calls[1][0].args.company).toBe("Company B");
		h.party.value = "Party B";
		expect(h.get()).toBeNull();
		await h.fetch();
		expect(h.get()?.rate).toBe(30);
		h.company.value = "Company A";
		h.party.value = "Party A";
		expect(h.get()?.rate).toBe(10);
	});
	it("discards delayed responses from the previous party", async () => {
		let resolve!: (value: any) => void;
		call.mockReturnValueOnce(
			new Promise((done) => {
				resolve = done;
			}),
		).mockResolvedValueOnce(response(kind, 25));
		const h = setup(kind);
		const pending = h.fetch();
		h.party.value = "Party B";
		await h.fetch();
		resolve(response(kind, 99));
		await pending;
		expect(h.get()?.rate).toBe(25);
	});
	it("keeps same-scope cached history offline and clears it when permission is removed", async () => {
		call.mockResolvedValue(response(kind, 10));
		const h = setup(kind);
		await h.fetch();
		offline.value = true;
		await h.fetch();
		expect(h.get()?.rate).toBe(10);
		expect(call).toHaveBeenCalledTimes(1);
		h.company.value = "Company B";
		await h.fetch();
		expect(h.get()).toBeNull();
		expect(call).toHaveBeenCalledTimes(1);
		h.enabled.value = false;
		expect(h.get()).toBeNull();
	});
	it("does not repopulate cleared caches from an in-flight request", async () => {
		let resolve!: (value: any) => void;
		call.mockReturnValueOnce(
			new Promise((done) => {
				resolve = done;
			}),
		);
		const h = setup(kind);
		const pending = h.fetch();
		h.clear();
		resolve(response(kind, 99));
		await pending;
		expect(h.get()).toBeNull();
	});
	it("cancels scheduled work when the component is disposed", async () => {
		const h = setup(kind);
		h.party.value = "New Party";
		scopes[scopes.length - 1].stop();
		await vi.runAllTimersAsync();
		expect(call).not.toHaveBeenCalled();
	});
});

describe("receipt history source", () => {
	it("loads receipts by POS profile and never reuses buying history after a mode change", async () => {
		const receiptMode = ref(true);
		const scope = effectScope();
		scopes.push(scope);
		const history = scope.run(() =>
			useLastBuyingRate({
				pos_profile: { name: "POS-1", company: "Company A" },
				displayedItems: [{ item_code: "ITEM" }],
				show_last_buying_rate: true,
				purchase_receipts: receiptMode,
			}),
		)!;
		call.mockResolvedValueOnce({
			message: {
				ITEM: {
					rate: 15,
					source: "purchase_receipt",
					invoice: "PRE-1",
				},
			},
		}).mockResolvedValueOnce({
			message: { ITEM: { rate: 25, source: "price_list" } },
		});
		await history.fetchLastBuyingRates();
		expect(call.mock.calls[0][0].method).toContain(
			"get_last_purchase_receipt_rates",
		);
		expect(call.mock.calls[0][0].args.pos_profile).toBe("POS-1");
		expect(call.mock.calls[0][0].args.company).toBeUndefined();
		expect(history.getLastBuyingRate({ item_code: "ITEM" })?.invoice).toBe(
			"PRE-1",
		);
		receiptMode.value = false;
		expect(history.getLastBuyingRate({ item_code: "ITEM" })).toBeNull();
		await history.fetchLastBuyingRates();
		expect(call.mock.calls[1][0].method).toContain("get_last_buying_rate");
		expect(history.getLastBuyingRate({ item_code: "ITEM" })?.rate).toBe(25);
	});
});
