// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import legacyFormat, {
	currencySymbol,
	displayPrecision,
	formatMoney,
	useFormat,
} from "../src/posapp/format";
import { useItemDisplay } from "../src/posapp/composables/pos/items/useItemDisplay";
import { useUIStore } from "../src/posapp/stores/uiStore";

beforeEach(() => {
	setActivePinia(createPinia());
	document.documentElement.dir = "ltr";
	document.documentElement.lang = "en";
	localStorage.clear();
	vi.stubGlobal("frappe", { defaults: { get_default: () => 2 } });
	vi.stubGlobal(
		"get_currency_symbol",
		(currency: string) =>
			({ USD: "$", KWD: "KD", JPY: "¥" })[currency] || currency,
	);
});
afterEach(() => vi.unstubAllGlobals());

describe("shared monetary presentation", () => {
	it("keeps field values symbol-free and adds exactly one symbol to complete labels", () => {
		expect(formatMoney(1234.5)).toBe("1,234.50");
		expect(formatMoney(1234.5, "USD")).toBe("$1,234.50");
		expect(formatMoney(-12.5, "USD")).toBe("-$12.50");
	});
	it("honors zero and three decimal POS Profile settings in both APIs", () => {
		const store = useUIStore();
		const format = useFormat();
		for (const precision of [0, 3]) {
			store.posProfile = { posa_decimal_precision: precision } as any;
			const expected = precision === 0 ? "12" : "12.345";
			expect(format.formatCurrency(12.345)).toBe(expected);
			expect(
				legacyFormat.methods.formatCurrency.call(
					{ currency_precision: precision },
					12.345,
				),
			).toBe(expected);
		}
	});
	it("preserves explicit rate precision and safe offline fallbacks", () => {
		expect(formatMoney(12.3456, "KWD", 3)).toContain("12.346");
		expect(formatMoney(12.3456, 4)).toBe("12.3456");
		for (const value of [null, undefined, NaN, Infinity, "invalid"]) {
			expect(formatMoney(value)).toBe("0.00");
		}
		vi.stubGlobal("get_currency_symbol", undefined);
		expect(currencySymbol("USD")).toBe("USD");
		expect(currencySymbol()).toBe("");
		expect(formatMoney(12, "LOCAL")).toBe("LOCAL\u00a012.00");
	});
	it("uses locale sign and symbol order for RTL without changing the value", () => {
		document.documentElement.dir = "rtl";
		document.documentElement.lang = "ar";
		const result = formatMoney(-1234.5, "USD");
		expect(result).toContain("١٬٢٣٤٫٥٠");
		expect(result.match(/\$/g)).toHaveLength(1);
		expect(result.indexOf("$")).toBeGreaterThan(result.indexOf("٥٠"));
		localStorage.setItem("use_western_numerals", "true");
		expect(formatMoney(1234.5)).toBe("1,234.50");
	});
	it("keeps catalog whole and fractional prices at the same configured precision", () => {
		const display = useItemDisplay();
		display.registerContext({ currency_precision: 3 });
		expect(display.ratePrecision(12)).toBe(3);
		expect(display.ratePrecision(12.34)).toBe(3);
		display.registerContext({ currency_precision: 0 });
		expect(display.ratePrecision(12.34)).toBe(0);
	});
	it("normalizes invalid display precision without throwing", () => {
		expect(displayPrecision(0)).toBe(0);
		expect(displayPrecision(2.8)).toBe(2);
		expect(displayPrecision(Infinity)).toBe(2);
		expect(displayPrecision(undefined, 3)).toBe(3);
		expect(displayPrecision(99)).toBe(20);
	});
});
