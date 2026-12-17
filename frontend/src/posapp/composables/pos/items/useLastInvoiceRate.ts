import {
	useRateHistory,
	unwrapRateContext,
	type MaybeRefLike,
	type HistoricalRate,
} from "./useRateHistory";

interface UseLastInvoiceRateContext {
	pos_profile?: MaybeRefLike<{ company?: string } | null>;
	customer?: MaybeRefLike<any>;
	displayedItems?: MaybeRefLike<Array<{ item_code?: string }>>;
	show_last_invoice_rate?: MaybeRefLike<boolean>;
	autoRefresh?: boolean;
}

export function useLastInvoiceRate(context: UseLastInvoiceRateContext = {}) {
	const history = useRateHistory({
		company: () => unwrapRateContext(context.pos_profile)?.company,
		party: () => unwrapRateContext(context.customer),
		enabled: () =>
			Boolean(unwrapRateContext(context.show_last_invoice_rate)),
		items: () => unwrapRateContext(context.displayedItems) || [],
		requireParty: true,
		autoRefresh: context.autoRefresh,
		label: "last invoice rates",
		load: async (company, customer, codes) => {
			const response = await frappe.call({
				method: "posawesome.posawesome.api.invoices.get_last_invoice_rates",
				args: { company, customer, item_codes: codes },
			});
			return Object.fromEntries(
				(
					(response?.message || []) as Array<
						HistoricalRate & { item_code: string }
					>
				)
					.filter((row) => row.item_code)
					.map((row) => [row.item_code, row]),
			);
		},
	});
	return {
		lastInvoiceRates: history.rates,
		lastInvoiceRateLoading: history.loading,
		fetchLastInvoiceRates: (codes: string[] = []) =>
			history.fetchRates(codes),
		refreshLastInvoiceRatesForVisibleItems: () => history.fetchRates(),
		scheduleLastInvoiceRateRefresh: history.schedule,
		getLastInvoiceRate: history.getRate,
		clearLastInvoiceRateCache: history.clear,
	};
}
