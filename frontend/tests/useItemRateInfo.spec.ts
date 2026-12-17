import { describe, expect, it } from "vitest";

import { useItemRateInfo } from "../src/posapp/composables/pos/items/useItemRateInfo";

describe("useItemRateInfo", () => {
	it("shows only last invoice rate for cashiers", () => {
		const rateInfo = useItemRateInfo({
			context: () => "pos",
			pos_profile: () => ({
				currency: "PKR",
				company_currency: "PKR",
				warehouse: "Stores - TC",
			}),
			is_pos_supervisor: () => false,
			getLastInvoiceRate: () => ({
				rate: 120,
				currency: "PKR",
				uom: "Nos",
				invoice: "SINV-001",
				posting_date: "2026-04-17",
			}),
			getLastBuyingRate: () => ({
				rate: 80,
				currency: "PKR",
				uom: "Nos",
				invoice: "PINV-001",
				posting_date: "2026-04-16",
				supplier: "Supp-1",
			}),
		});

		const payload = rateInfo.getItemRateInfo({
			item_code: "ITEM-001",
			stock_uom: "Nos",
			manufacturing_cost: 75,
			manufacturing_cost_source: "bom",
			manufacturing_bom: "BOM-ITEM-001",
		});

		expect(payload.entries.map((entry) => entry.key)).toEqual(["sale"]);
		expect(payload.lastSale.visible).toBe(true);
		expect(payload.lastPurchase.visible).toBe(false);
		expect(payload.cost.visible).toBe(false);
	});

	it("shows sale, purchase, and manufacturing cost for supervisors", () => {
		const rateInfo = useItemRateInfo({
			context: () => "pos",
			pos_profile: () => ({
				currency: "PKR",
				company_currency: "PKR",
				warehouse: "Stores - TC",
			}),
			is_pos_supervisor: () => true,
			getLastInvoiceRate: () => ({
				rate: 120,
				currency: "PKR",
				uom: "Nos",
				invoice: "SINV-001",
				posting_date: "2026-04-17",
			}),
			getLastBuyingRate: () => null,
		});

		const payload = rateInfo.getItemRateInfo({
			item_code: "ITEM-001",
			stock_uom: "Nos",
			manufacturing_cost: 75,
			manufacturing_cost_source: "bom",
			manufacturing_bom: "BOM-ITEM-001",
		});

		expect(payload.entries.map((entry) => entry.key)).toEqual([
			"sale",
			"purchase",
			"cost",
		]);
		expect(payload.lastSale.available).toBe(true);
		expect(payload.lastSale.rate).toBe(120);
		expect(payload.lastSale.source).toBe("SINV-001");
		expect(payload.lastPurchase.available).toBe(false);
		expect(payload.lastPurchase.rowLabel).toBe(
			"Last Purchase Receipt Rate",
		);
		expect(payload.cost.available).toBe(true);
		expect(payload.cost.rate).toBe(75);
		expect(payload.cost.rowLabel).toBe("Manufacturing Cost");
		expect(payload.cost.sourceKey).toBe("bom");
		expect(payload.cost.source).toBe("BOM-ITEM-001");
	});

	it("uses warehouse valuation instead of standard rate when bom cost is unavailable", () => {
		const rateInfo = useItemRateInfo({
			context: () => "purchase",
			pos_profile: () => ({
				currency: "PKR",
				company_currency: "PKR",
				warehouse: "Stores - TC",
			}),
			is_pos_supervisor: () => true,
			getLastInvoiceRate: () => null,
			getLastBuyingRate: () => ({
				rate: 98,
				currency: "PKR",
				uom: "Kg",
				source: "price_list",
				posting_date: "2026-04-10",
				supplier: "Supp-1",
			}),
		});

		const payload = rateInfo.getItemRateInfo({
			item_code: "ITEM-002",
			purchase_uom: "Box",
			stock_uom: "Kg",
			warehouse_valuation_rate: 64,
			valuation_warehouse: "Stores - TC",
			standard_rate: 0,
			valuation_rate: 64,
		});

		expect(payload.lastSale.available).toBe(false);
		expect(payload.lastPurchase.available).toBe(true);
		expect(payload.lastPurchase.source).toBe("Supplier Price List");
		expect(payload.lastPurchase.rowLabel).toBe("Supplier Price List");
		expect(payload.cost.available).toBe(true);
		expect(payload.cost.rate).toBe(64);
		expect(payload.cost.rowLabel).toBe("Cost");
		expect(payload.cost.sourceKey).toBe("warehouse_valuation_rate");
		expect(payload.cost.uom).toBe("Kg");
		expect(payload.cost.source).toBe("Warehouse Valuation");
	});

	it("uses warehouse valuation with an explicit source warehouse", () => {
		const rateInfo = useItemRateInfo({
			context: () => "purchase",
			pos_profile: () => ({
				currency: "PKR",
				company_currency: "PKR",
				warehouse: "Stores - TC",
			}),
			is_pos_supervisor: () => true,
			getLastInvoiceRate: () => null,
			getLastBuyingRate: () => null,
		});

		const payload = rateInfo.getItemRateInfo({
			item_code: "ITEM-003",
			stock_uom: "Kg",
			warehouse_valuation_rate: 52,
			valuation_warehouse: "Stores - TC",
		});

		expect(payload.cost.available).toBe(true);
		expect(payload.cost.rowLabel).toBe("Cost");
		expect(payload.cost.sourceKey).toBe("warehouse_valuation_rate");
		expect(payload.cost.source).toBe("Warehouse Valuation");
	});
	it.each([undefined, null, 0, -1, NaN, Infinity, "bad"])(
		"does not invent a cost for missing/invalid warehouse valuation %s",
		(value) => {
			const { cost } = useItemRateInfo({
				is_pos_supervisor: true,
				pos_profile: {
					warehouse: "Stores - TC",
					currency: "USD",
					company_currency: "OMR",
				},
			}).getItemRateInfo({
				warehouse_valuation_rate: value,
				valuation_warehouse: "Stores - TC",
				standard_rate: 500,
				valuation_rate: 200,
			});
			expect(cost.available).toBe(false);
			expect(cost.label).toBe("Cost unavailable");
			expect(cost.rate).toBeNull();
		},
	);
	it("rejects valuation from another warehouse and uses the original company currency", () => {
		const info = useItemRateInfo({
			is_pos_supervisor: true,
			pos_profile: { warehouse: "Stores - TC", currency: "USD" },
		});
		expect(
			info.getItemRateInfo({
				warehouse_valuation_rate: 14.94,
				valuation_warehouse: "Other - TC",
			}).cost.available,
		).toBe(false);
		const cost = info.getItemRateInfo({
			warehouse_valuation_rate: 14.94,
			valuation_warehouse: "Stores - TC",
			stock_uom: "Pair",
			purchase_uom: "Box",
			cost_currency: "OMR",
		}).cost;
		expect(cost).toMatchObject({
			rate: 14.94,
			currency: "OMR",
			uom: "Pair",
			meta: "Stores - TC",
		});
	});
	it("preserves each history row's currency, UOM, document and date", () => {
		const info = useItemRateInfo({
			is_pos_supervisor: true,
			pos_profile: { currency: "OMR" },
			getLastInvoiceRate: () => ({
				rate: 24.9,
				currency: "USD",
				uom: "Pair",
				invoice: "SINV-1",
				posting_date: "2026-12-08",
			}),
			getLastBuyingRate: () => ({
				rate: 120,
				currency: "EUR",
				uom: "Box",
				invoice: "PINV-1",
				posting_date: "2026-12-07",
				supplier: "Supplier A",
				source: "last_invoice",
			}),
		});
		const result = info.getItemRateInfo({ stock_uom: "Pair" });
		expect(result.lastSale).toMatchObject({
			rate: 24.9,
			currency: "USD",
			uom: "Pair",
			source: "SINV-1",
			date: "2026-12-08",
		});
		expect(result.lastPurchase).toMatchObject({
			rate: 120,
			currency: "EUR",
			uom: "Box",
			source: "PINV-1",
			date: "2026-12-07",
			meta: "Supplier A",
		});
	});
	it("rejects nonfinite history rates but retains a genuine zero invoice rate", () => {
		const info = useItemRateInfo({
			is_pos_supervisor: true,
			getLastInvoiceRate: () => ({ rate: 0 }),
			getLastBuyingRate: () => ({ rate: NaN }),
		});
		expect(info.getItemRateInfo({}).lastSale).toMatchObject({
			available: true,
			rate: 0,
		});
		expect(info.getItemRateInfo({}).lastPurchase.available).toBe(false);
	});
	it("labels receipt history and preserves the receipt document, currency and UOM", () => {
		const info = useItemRateInfo({
			context: "pos",
			is_pos_supervisor: true,
			getLastBuyingRate: () => ({
				rate: 150,
				currency: "USD",
				uom: "Box",
				invoice: "MAT-PRE-1",
				source: "purchase_receipt",
				posting_date: "2026-12-08",
				supplier: "Supplier",
			}),
		});
		expect(
			info.getItemRateInfo({ stock_uom: "Pair" }).lastPurchase,
		).toMatchObject({
			rowLabel: "Last Purchase Receipt Rate",
			rate: 150,
			currency: "USD",
			uom: "Box",
			source: "MAT-PRE-1",
			date: "2026-12-08",
			meta: "Supplier",
		});
	});
});
