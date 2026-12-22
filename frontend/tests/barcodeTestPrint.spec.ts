import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

const mocks = vi.hoisted(() => ({ show: vi.fn(), html: vi.fn(), raw: vi.fn(), write: vi.fn() }));
vi.mock("../src/posapp/stores/toastStore", () => ({ useToastStore: () => ({ show: mocks.show }) }));
vi.mock("../src/posapp/stores/uiStore", () => ({
	useUIStore: () => ({ posProfile: { currency: "USD", posa_enable_print_audit: 0 } }),
}));
vi.mock("../src/posapp/services/qzTray", () => ({
	printHtmlViaQz: mocks.html, sendRawToQz: mocks.raw, qzConnected: ref(true),
}));
import { useBarcodePrintOutput } from "../src/posapp/composables/pos/items/useBarcodePrintOutput";

describe("barcode test printing", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubGlobal("__", (value: string) => value);
		vi.stubGlobal("window", { open: vi.fn(() => ({
			document: { write: mocks.write, close: vi.fn() },
			matchMedia: vi.fn(() => ({})),
		})) });
	});
	afterEach(() => vi.unstubAllGlobals());

	it.each(["browser", "html", "zpl", "epl"])("prints one copy through %s without changing the queue", async (method) => {
		const output = useBarcodePrintOutput();
		output.symbology.value = "CODE128";
		const queue = [
			{ item_code: "EMPTY", barcode: "", qty: 5 },
			{ item_code: "FIRST", item_name: "First item", barcode: "ABC123", qty: 20, price: 12 },
			{ item_code: "SECOND", barcode: "XYZ789", qty: 10 },
		];
		const original = JSON.stringify(queue);
		if (method !== "browser") output.outputFormat.value = method as "html" | "zpl" | "epl";
		await output.printTestLabel(queue, method === "browser" ? "browser" : "thermal");
		expect(JSON.stringify(queue)).toBe(original);
		const content = method === "browser" ? mocks.write.mock.calls[0]?.[0]
			: method === "html" ? mocks.html.mock.calls[0]?.[0] : mocks.raw.mock.calls[0]?.[0];
		expect(content).toContain("ABC123");
		expect(content).not.toContain("XYZ789");
		if (method === "browser" || method === "html") {
			expect(content.match(/class="label"/g)).toHaveLength(1);
			expect(content).toContain("USD");
		} else if (method === "zpl") {
			expect(content.match(/\^XA/g)).toHaveLength(1);
		} else {
			expect(content).toContain("P1");
		}
	});

	it("does not send an empty queue to a printer", async () => {
		await useBarcodePrintOutput().printTestLabel([]);
		expect(mocks.write).not.toHaveBeenCalled();
		expect(mocks.raw).not.toHaveBeenCalled();
		expect(mocks.html).not.toHaveBeenCalled();
		expect(mocks.show).toHaveBeenCalled();
	});
});
