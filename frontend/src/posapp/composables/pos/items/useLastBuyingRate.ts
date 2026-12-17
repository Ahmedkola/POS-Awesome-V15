import {
	useRateHistory,
	unwrapRateContext,
	type MaybeRefLike,
} from "./useRateHistory";

interface UseLastBuyingRateContext {
	pos_profile?: MaybeRefLike<{ company?: string } | null>;
	supplier?: MaybeRefLike<any>;
	displayedItems?: MaybeRefLike<Array<{ item_code?: string }>>;
	show_last_buying_rate?: MaybeRefLike<boolean>;
}

export function useLastBuyingRate(context: UseLastBuyingRateContext = {}) {
	const history = useRateHistory({
		company: () => unwrapRateContext(context.pos_profile)?.company,
		party: () => unwrapRateContext(context.supplier),
		enabled: () =>
			Boolean(unwrapRateContext(context.show_last_buying_rate)),
		items: () => unwrapRateContext(context.displayedItems) || [],
		label: "last buying rates",
		load: async (company, supplier, codes) => {
			const response = await frappe.call({
				method: "posawesome.posawesome.api.purchase_orders.get_last_buying_rate",
				args: {
					company,
					supplier: supplier || null,
					item_codes: JSON.stringify(codes),
				},
			});
			return response?.message || {};
		},
	});
	return {
		lastBuyingRates: history.rates,
		lastBuyingRateLoading: history.loading,
		getLastBuyingRate: history.getRate,
		fetchLastBuyingRates: () => history.fetchRates(),
		scheduleLastBuyingRateRefresh: history.schedule,
		clearLastBuyingRateCache: history.clear,
	};
}
