type MaybeRefLike<T> = T | { value: T } | (() => T);

type InvoiceRateInfo = {
	rate?: number;
	currency?: string;
	invoice?: string;
	uom?: string;
	posting_date?: string;
};

type BuyingRateInfo = {
	rate?: number;
	currency?: string;
	uom?: string;
	source?: string;
	invoice?: string;
	posting_date?: string;
	supplier?: string;
};

export type ItemRateInfoEntry = {
	key?: "sale" | "purchase" | "cost";
	visible: boolean;
	available: boolean;
	rowLabel: string;
	label: string;
	rate: number | null;
	currency: string | null;
	uom: string | null;
	source: string | null;
	sourceKey: string | null;
	date: string | null;
	meta: string | null;
};

export type ItemRateInfoPayload = {
	entries: ItemRateInfoEntry[];
	lastSale: ItemRateInfoEntry;
	lastPurchase: ItemRateInfoEntry;
	cost: ItemRateInfoEntry;
};

interface UseItemRateInfoContext {
	context?: MaybeRefLike<string>;
	pos_profile?: MaybeRefLike<{
		currency?: string;
		company_currency?: string;
		warehouse?: string;
	} | null>;
	is_pos_supervisor?: MaybeRefLike<boolean>;
	getLastInvoiceRate?: (item: any) => InvoiceRateInfo | null;
	getLastBuyingRate?: (item: any) => BuyingRateInfo | null;
}

const unwrapValue = <T>(source: MaybeRefLike<T> | undefined): T | undefined => {
	if (typeof source === "function") {
		return (source as () => T)();
	}
	if (source && typeof source === "object" && "value" in source) {
		return (source as { value: T }).value;
	}
	return source as T | undefined;
};

const buildEntry = (entry: Partial<ItemRateInfoEntry>): ItemRateInfoEntry => ({
	visible: true,
	available: false,
	rowLabel: "",
	label: "Not available",
	rate: null,
	currency: null,
	uom: null,
	source: null,
	sourceKey: null,
	date: null,
	meta: null,
	...entry,
});

const parseFiniteNumber = (value: unknown) => {
	if (value === null || value === undefined || value === "") {
		return null;
	}
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : null;
};

export function useItemRateInfo(context: UseItemRateInfoContext = {}) {
	const getLastInvoiceRate = context.getLastInvoiceRate || (() => null);
	const getLastBuyingRate = context.getLastBuyingRate || (() => null);
	const isSupervisor = () => Boolean(unwrapValue(context.is_pos_supervisor));

	const resolveProfileCurrency = () => {
		const profile = unwrapValue(context.pos_profile);
		return profile?.company_currency || profile?.currency || null;
	};

	const buildSaleEntry = (item: any): ItemRateInfoEntry => {
		const row = getLastInvoiceRate(item);
		if (!row || parseFiniteNumber(row.rate) === null) {
			return buildEntry({
				key: "sale",
				rowLabel: "Last Invoice Rate",
			});
		}
		return buildEntry({
			key: "sale",
			rowLabel: "Last Invoice Rate",
			available: true,
			rate: Number(row.rate),
			currency: row.currency || resolveProfileCurrency(),
			uom: row.uom || item?.stock_uom || null,
			source: row.invoice || null,
			sourceKey: "last_invoice_rate",
			date: row.posting_date || null,
			meta: null,
		});
	};

	const buildPurchaseEntry = (item: any): ItemRateInfoEntry => {
		const row = getLastBuyingRate(item);
		if (!row || parseFiniteNumber(row.rate) === null) {
			return buildEntry({
				key: "purchase",
				rowLabel:
					unwrapValue(context.context) === "pos"
						? "Last Purchase Receipt Rate"
						: "Last Purchase Rate",
				visible: isSupervisor(),
			});
		}

		const source =
			row.invoice ||
			(row.source === "price_list" ? "Supplier Price List" : null) ||
			row.source ||
			null;

		return buildEntry({
			key: "purchase",
			rowLabel:
				row.source === "price_list"
					? "Supplier Price List"
					: row.source === "purchase_receipt"
						? "Last Purchase Receipt Rate"
						: "Last Purchase Rate",
			visible: isSupervisor(),
			available: true,
			rate: Number(row.rate),
			currency: row.currency || resolveProfileCurrency(),
			uom: row.uom || item?.purchase_uom || item?.stock_uom || null,
			source,
			sourceKey: row.source || "last_buying_rate",
			date: row.posting_date || null,
			meta: row.supplier || null,
		});
	};

	const buildCostEntry = (item: any): ItemRateInfoEntry => {
		const profileCurrency = item?.cost_currency || resolveProfileCurrency();
		const manufacturingCost = parseFiniteNumber(item?.manufacturing_cost);
		if (
			manufacturingCost !== null &&
			manufacturingCost > 0 &&
			String(item?.manufacturing_cost_source || "") === "bom"
		) {
			return buildEntry({
				key: "cost",
				rowLabel: "Manufacturing Cost",
				visible: isSupervisor(),
				available: true,
				rate: manufacturingCost,
				currency: profileCurrency,
				uom: item?.stock_uom || null,
				source: item?.manufacturing_bom || "BOM",
				sourceKey: "bom",
				date: null,
				meta: null,
			});
		}

		const valuationRate = parseFiniteNumber(item?.warehouse_valuation_rate);
		const warehouse = unwrapValue(context.pos_profile)?.warehouse;
		const matchesWarehouse = Boolean(
			warehouse && item?.valuation_warehouse === warehouse,
		);
		if (valuationRate !== null && valuationRate > 0 && matchesWarehouse) {
			return buildEntry({
				key: "cost",
				rowLabel: "Cost",
				visible: isSupervisor(),
				available: true,
				rate: valuationRate,
				currency: profileCurrency,
				uom: item?.stock_uom || null,
				source: "Warehouse Valuation",
				sourceKey: "warehouse_valuation_rate",
				date: null,
				meta: warehouse,
			});
		}

		return buildEntry({
			key: "cost",
			rowLabel: "Cost",
			label: "Cost unavailable",
			visible: isSupervisor(),
		});
	};

	const getItemRateInfo = (item: any): ItemRateInfoPayload => {
		// Use BOM-derived unit cost for manufactured items when available; otherwise
		// use only valuation explicitly scoped to the active POS warehouse.
		const lastSale = buildSaleEntry(item);
		const lastPurchase = buildPurchaseEntry(item);
		const cost = buildCostEntry(item);
		return {
			entries: [lastSale, lastPurchase, cost].filter(
				(entry) => entry.visible,
			),
			lastSale,
			lastPurchase,
			cost,
		};
	};

	return {
		getItemRateInfo,
		resolveProfileCurrency,
		getContext: () => unwrapValue(context.context),
	};
}
