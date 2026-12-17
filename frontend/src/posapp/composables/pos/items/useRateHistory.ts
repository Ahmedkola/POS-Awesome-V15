import {
	computed,
	getCurrentScope,
	onScopeDispose,
	shallowRef,
	watch,
} from "vue";
import { debounce } from "lodash";
import { isOffline } from "../../../../offline/index";

export type MaybeRefLike<T> = T | { value: T } | (() => T);
export const unwrapRateContext = <T>(
	source: MaybeRefLike<T> | undefined,
): T | undefined => {
	if (typeof source === "function") return (source as () => T)();
	if (source && typeof source === "object" && "value" in source)
		return (source as { value: T }).value;
	return source as T | undefined;
};

export type HistoricalRate = {
	rate?: number;
	currency?: string;
	uom?: string;
	invoice?: string;
	posting_date?: string;
	source?: string;
	supplier?: string;
};

/** History stays in the original invoice currency/UOM, isolated by company and party. */
export function useRateHistory(options: {
	company: () => string | undefined;
	party: () => unknown;
	enabled: () => boolean;
	items: () => Array<{ item_code?: string }>;
	requireParty?: boolean;
	scopeKey?: () => string;
	autoRefresh?: boolean;
	load: (
		company: string,
		party: string,
		codes: string[],
	) => Promise<Record<string, HistoricalRate>>;
	label: string;
}) {
	const rates = shallowRef<Record<string, HistoricalRate>>({});
	const loading = shallowRef(false);
	const cache = new Map<string, Record<string, HistoricalRate>>();
	let requestId = 0;
	const party = computed(() => {
		const value = options.party();
		if (typeof value === "string") return value;
		if (value && typeof value === "object")
			return String((value as { name?: string }).name || "");
		return "";
	});
	const scope = computed(() =>
		JSON.stringify([
			options.company() || "",
			party.value,
			options.scopeKey?.() || "",
		]),
	);
	const enabled = computed(
		() =>
			options.enabled() &&
			!!options.company() &&
			(!options.requireParty || !!party.value),
	);

	const fetchRates = async (
		codes = options.items().map((item) => item.item_code || ""),
	) => {
		const id = ++requestId;
		const key = scope.value;
		const company = options.company() || "";
		const currentParty = party.value;
		loading.value = false;
		if (!enabled.value) {
			rates.value = {};
			return rates.value;
		}
		const cached = cache.get(key) || {};
		rates.value = cached;
		const missing = [...new Set(codes.filter(Boolean))].filter(
			(code) => !(code in cached),
		);
		if (!missing.length || isOffline()) return rates.value;
		loading.value = true;
		try {
			const result = await options.load(company, currentParty, missing);
			if (id !== requestId || key !== scope.value || !enabled.value)
				return rates.value;
			const merged = { ...cached, ...result };
			cache.set(key, merged);
			rates.value = merged;
		} catch (error) {
			console.error(`Failed to fetch ${options.label}`, error);
			if (id === requestId && key === scope.value) rates.value = cached;
		} finally {
			if (id === requestId) loading.value = false;
		}
		return rates.value;
	};
	const scheduler = debounce(() => {
		void fetchRates();
	}, 200);
	const schedule = () => {
		if (enabled.value) scheduler();
		else {
			scheduler.cancel();
			++requestId;
			rates.value = {};
			loading.value = false;
		}
	};
	const clear = () => {
		scheduler.cancel();
		++requestId;
		cache.clear();
		rates.value = {};
		loading.value = false;
	};
	watch(
		[scope, enabled],
		() => {
			scheduler.cancel();
			++requestId;
			rates.value = enabled.value ? cache.get(scope.value) || {} : {};
			loading.value = false;
			schedule();
		},
		{ flush: "sync" },
	);
	if (options.autoRefresh) watch(() => options.items(), schedule);
	if (getCurrentScope()) onScopeDispose(clear);
	return {
		rates,
		loading,
		fetchRates,
		schedule,
		clear,
		getRate: (item: { item_code?: string } | null | undefined) =>
			enabled.value && item?.item_code
				? rates.value[item.item_code] || null
				: null,
	};
}
