import {
	useRateHistory,
	unwrapRateContext,
	type MaybeRefLike,
} from "./useRateHistory";

interface UseLastBuyingRateContext {
	pos_profile?: MaybeRefLike<{ name?: string; company?: string } | null>;
	supplier?: MaybeRefLike<any>;
	purchase_receipts?: MaybeRefLike<boolean>;
	displayedItems?: MaybeRefLike<Array<{ item_code?: string }>>;
	show_last_buying_rate?: MaybeRefLike<boolean>;
}

export function useLastBuyingRate(context: UseLastBuyingRateContext = {}) {
	const receiptMode = () =>
		Boolean(unwrapRateContext(context.purchase_receipts));
	const history = useRateHistory({
		scopeKey: () =>
			`${unwrapRateContext(context.pos_profile)?.name || ""}:${receiptMode()}`,
		company: () => unwrapRateContext(context.pos_profile)?.company,
		party: () => unwrapRateContext(context.supplier),
		enabled: () =>
			Boolean(unwrapRateContext(context.show_last_buying_rate)),
		items: () => unwrapRateContext(context.displayedItems) || [],
		label: "last buying rates",
		load: async (company, supplier, codes) => {
			const response = await frappe.call({
				method: receiptMode()
					? "posawesome.posawesome.api.purchase_orders.get_last_purchase_receipt_rates"
					: "posawesome.posawesome.api.purchase_orders.get_last_buying_rate",
				args: {
					...(receiptMode()
						? {
								pos_profile: unwrapRateContext(
									context.pos_profile,
								)?.name,
							}
						: { company }),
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
