// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import ItemRateInfoMenu from "../src/posapp/components/pos/items/ItemRateInfoMenu.vue";
import { useItemRateInfo } from "../src/posapp/composables/pos/items/useItemRateInfo";

const renderMenu = (
	supervisor = true,
	cost: number | null = 14.94,
	buying: any = null,
) => {
	const rateInfo = useItemRateInfo({
		context: "pos",
		is_pos_supervisor: supervisor,
		pos_profile: {
			warehouse: "Footwear Retail - DFO",
			company_currency: "OMR",
		},
		getLastInvoiceRate: () => ({
			rate: 24.9,
			currency: "OMR",
			uom: "Pair",
			invoice: "ACC-SINV-2026-00002",
			posting_date: "2026-12-08",
		}),
		getLastBuyingRate: () => buying,
	}).getItemRateInfo({
		stock_uom: "Pair",
		standard_rate: 0,
		warehouse_valuation_rate: cost,
		valuation_warehouse: "Footwear Retail - DFO",
	});
	return mount(ItemRateInfoMenu, {
		props: {
			rateInfo,
			currencySymbol: (currency: string) => currency,
			formatCurrency: (value: number, _currency: string, precision: number) =>
				value.toFixed(precision),
			ratePrecision: (value: number) => Math.max(2, String(value).split(".")[1]?.length || 0),
		},
		global: {
			components: {
				VMenu: defineComponent({
					setup(_, { slots }) {
						return () => h("div", {}, slots.default?.());
					},
				}),
				VBtn: defineComponent({
					setup() {
						return () => h("button");
					},
				}),
				VIcon: defineComponent({
					setup() {
						return () => h("span");
					},
				}),
			},
		},
	});
};
describe("rate info menu", () => {
	it("renders the screenshot item's sale, missing purchase and warehouse cost", () => {
		const menu = renderMenu();
		const rows = menu.findAll(".item-rate-info-row");
		expect(rows).toHaveLength(3);
		expect(rows[0].text()).toContain("OMR 24.90 / Pair");
		expect(rows[0].text()).toContain("2026-12-08");
		expect(rows[0].text()).toContain("ACC-SINV-2026-00002");
		expect(rows[1].text()).toContain("Last Purchase Receipt Rate");
		expect(rows[1].text()).toContain("Not available");
		expect(rows[2].text()).toContain("OMR 14.94 / Pair");
		expect(rows[2].text()).toContain("Warehouse Valuation");
		expect(rows[2].text()).toContain("Footwear Retail - DFO");
		expect(menu.text()).not.toContain("Standard Rate");
	});
	it("labels missing cost instead of displaying a false zero", () => {
		expect(renderMenu(true, null).text()).toContain("Cost unavailable");
	});
	it("rounds cost display to two decimals while preserving purchase rate precision", () => {
		const rows = renderMenu(true, 14.090166667, {
			rate: 150.12345,
			currency: "USD",
			uom: "Box",
			source: "purchase_receipt",
		}).findAll(".item-rate-info-row");
		expect(rows[2].find(".item-rate-info-row__value").text()).toBe("OMR 14.09 / Pair");
		expect(rows[1].text()).toContain("USD 150.12345 / Box");
	});
	it("labels supplier prices separately and preserves purchase currency and UOM", () => {
		const rows = renderMenu(true, 14.94, {
			rate: 150,
			currency: "USD",
			uom: "Box",
			source: "price_list",
			supplier: "Supplier A",
		}).findAll(".item-rate-info-row");
		expect(rows[1].text()).toContain("Supplier Price List");
		expect(rows[1].text()).toContain("USD 150.00 / Box");
		expect(rows[1].text()).not.toContain("Last Purchase Rate");
	});
	it("does not render purchase or cost values for cashiers", () => {
		const menu = renderMenu(false);
		expect(menu.findAll(".item-rate-info-row")).toHaveLength(1);
		expect(menu.text()).not.toContain("14.94");
	});
	it("renders the purchase receipt reference and original receipt rate", () => {
		const row = renderMenu(true, 14.94, {
			rate: 150,
			currency: "USD",
			uom: "Box",
			source: "purchase_receipt",
			invoice: "MAT-PRE-1",
			posting_date: "2026-12-08",
			supplier: "Supplier A",
		}).findAll(".item-rate-info-row")[1];
		expect(row.text()).toContain("Last Purchase Receipt Rate");
		expect(row.text()).toContain("USD 150.00 / Box");
		expect(row.text()).toContain("MAT-PRE-1 | Supplier A | 2026-12-08");
	});
});
