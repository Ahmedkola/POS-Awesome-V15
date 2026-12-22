// @vitest-environment jsdom
import onScanSource from "../../posawesome/posawesome/page/posapp/onscan.js?raw";
import { createApp, defineComponent, h, nextTick, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerItemsSelectorTypeToSearch } from "../src/posapp/composables/pos/items/useItemsSelectorTypeToSearch";
import { useScannerInput } from "../src/posapp/composables/pos/items/useScannerInput";
import { useItemsSelectorSearch } from "../src/posapp/composables/pos/items/useItemsSelectorSearch";

vi.mock("../src/posapp/stores/toastStore", () => ({
	useToastStore: () => ({ show: vi.fn() }),
}));

// Exercise the bundled document detector alongside the actual search/scan
// composables, including DOM bubbling and scanner Enter suffixes.
describe("keyboard scanner workflow", () => {
	let unmount: () => void;
	beforeEach(() => {
		vi.useFakeTimers();
		vi.stubGlobal("__", (text: string) => text);
		const module = { exports: {} };
		new Function("module", "exports", onScanSource)(module, module.exports);
		vi.stubGlobal("onScan", module.exports);
	});
	afterEach(() => {
		unmount?.();
		document.body.innerHTML = "";
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	function mountScanner(onScan: (code: string) => Promise<void> | void) {
		let scanner!: ReturnType<typeof useScannerInput>;
		const query = ref("");
		const selected = vi.fn();
		const root = document.createElement("div");
		document.body.append(root);
		const app = createApp(
			defineComponent({
				setup() {
					scanner = useScannerInput({
						onScan,
						getSearchInput: () => query.value,
						clearSearch: () => {
							query.value = "";
						},
						focusSearch: () => root.querySelector("input")?.focus(),
					});
					const search = useItemsSelectorSearch({
						getVM: () => ({ search_input: query.value }),
						scannerInput: scanner,
						itemSelection: {
							highlightedIndex: 0,
							selectHighlightedItem: selected,
							clearHighlightedItem: vi.fn(),
						},
					});
					return () =>
						h("input", {
							"data-pos-keyboard-target": "item-search",
							value: query.value,
							onInput: (event: Event) => {
								query.value = (
									event.target as HTMLInputElement
								).value;
								scanner.handleSearchInput(query.value);
							},
							onKeydown: (event: KeyboardEvent) =>
								event.key === "Enter"
									? search.onEnter(event)
									: scanner.handleSearchKeydown(event),
						});
				},
			}),
		);
		app.mount(root);
		unmount = () => app.unmount();
		return {
			input: root.querySelector("input")!,
			scanner,
			selected,
			query,
		};
	}

	async function scan(target: HTMLElement, code: string, terminate = true) {
		for (const key of [...code, ...(terminate ? ["Enter"] : [])]) {
			const event = new KeyboardEvent("keydown", {
				key,
				keyCode: key === "Enter" ? 13 : key.toUpperCase().charCodeAt(0),
				bubbles: true,
				cancelable: true,
			});
			target.dispatchEvent(event);
			if (
				!event.defaultPrevented &&
				key !== "Enter" &&
				target instanceof HTMLInputElement
			) {
				target.value += key;
				target.dispatchEvent(new Event("input", { bubbles: true }));
			}
			await vi.advanceTimersByTimeAsync(5);
			await nextTick();
		}
	}

	it("adds repeated scans once each, preserves order and never selects stale results", async () => {
		let finish!: () => void;
		const onScan = vi
			.fn()
			.mockImplementationOnce(
				() =>
					new Promise<void>((resolve) => {
						finish = resolve;
					}),
			)
			.mockResolvedValue(undefined);
		const { input, selected } = mountScanner(onScan);
		await scan(input, "123456789012");
		await scan(input, "123456789012");
		await scan(input, "ABC123");
		expect(onScan).toHaveBeenCalledTimes(1);
		finish();
		await vi.advanceTimersByTimeAsync(500);
		expect(onScan.mock.calls.map(([code]) => code)).toEqual([
			"123456789012",
			"123456789012",
			"ABC123",
		]);
		expect(selected).not.toHaveBeenCalled();
		expect(input.value).toBe("");
		expect(document.activeElement).toBe(input);
	});

	it("accepts the next scan after a stock rejection without acknowledgement", async () => {
		const onScan = vi.fn((code: string) => {
			if (code === "000000000000")
				scanner.showScanError({ message: "Out of stock", code });
		});
		const { input, scanner } = mountScanner(onScan);
		await scan(input, "000000000000");
		await scan(input, "123456789012");
		await vi.advanceTimersByTimeAsync(200);
		expect(onScan).toHaveBeenCalledTimes(2);
		expect(scanner.scanErrorDialog.value).toBe(false);
		expect(scanner.scannerLocked.value).toBe(false);
		expect(scanner.pendingScanCode.value).toBe("");
		expect(document.activeElement).toBe(input);
	});

	it("recognizes an alphanumeric scan whose first character is injected by type-to-search", async () => {
		const onScan = vi.fn();
		const { input, scanner, query } = mountScanner(onScan);
		const cleanup = registerItemsSelectorTypeToSearch({
			getContext: () => "pos",
			activeView: ref("items"),
			cameraScannerActive: ref(false),
			prepareSearchInjection: () => {
				query.value = "";
			},
			revealItemSearchView: () => {},
			requestForegroundItemSearchFocus: () => input.focus(),
			appendSearchCharacter: (key) => {
				query.value += key;
				scanner.handleSearchInput(query.value);
			},
		});
		const originalUnmount = unmount;
		unmount = () => {
			cleanup();
			originalUnmount();
		};
		await scan(document.body, "A", false);
		// The remaining hardware keystrokes target the newly focused field.
		await scan(input, "BC1234");
		await vi.advanceTimersByTimeAsync(200);
		expect(onScan).toHaveBeenCalledTimes(1);
		expect(onScan).toHaveBeenCalledWith("ABC1234");
	});

	it("terminates document scans on Enter without a second idle detection", async () => {
		const onScan = vi.fn();
		mountScanner(onScan);
		await scan(document.body, "ABC123");
		expect(onScan).toHaveBeenCalledTimes(1);
		expect(onScan).toHaveBeenCalledWith("ABC123");
		await vi.advanceTimersByTimeAsync(200);
		expect(onScan).toHaveBeenCalledTimes(1);
	});
});
