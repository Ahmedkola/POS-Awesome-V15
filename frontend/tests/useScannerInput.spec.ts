import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/posapp/stores/toastStore", () => ({
	useToastStore: () => ({
		show: vi.fn(),
	}),
}));

import { useScannerInput } from "../src/posapp/composables/pos/items/useScannerInput";

describe("useScannerInput", () => {
	let now = 0;

	beforeEach(() => {
		vi.useFakeTimers();
		(globalThis as any).__ = (value: string) => value;
		now = 0;
		vi.spyOn(performance, "now").mockImplementation(() => now);
	});

	afterEach(() => {
		vi.runOnlyPendingTimers();
		vi.useRealTimers();
		vi.restoreAllMocks();
		delete (globalThis as any).__;
	});

	it("auto-processes rapid numeric input without requiring Enter", async () => {
		let searchValue = "";
		const onScan = vi.fn().mockResolvedValue(undefined);
		const scanner = useScannerInput({
			onScan,
			getSearchInput: () => searchValue,
		});

		searchValue = "123456789012";
		scanner.handleSearchInput(searchValue);

		now += 150;
		await vi.advanceTimersByTimeAsync(150);
		now += 32;
		await vi.advanceTimersByTimeAsync(32);

		expect(onScan).toHaveBeenCalledTimes(1);
		expect(onScan).toHaveBeenCalledWith("123456789012");
	});

	it("does not auto-process short numeric input", async () => {
		let searchValue = "";
		const onScan = vi.fn().mockResolvedValue(undefined);
		const scanner = useScannerInput({
			onScan,
			getSearchInput: () => searchValue,
		});

		searchValue = "12345";
		scanner.handleSearchInput(searchValue);
		now += 220;
		await vi.advanceTimersByTimeAsync(220);

		expect(onScan).not.toHaveBeenCalled();
	});

	it("queues repeated and different barcodes in order while an addition is pending", async () => {
		let finishScan!: () => void;
		const onScan = vi
			.fn()
			.mockImplementationOnce(
				() =>
					new Promise<void>((resolve) => {
						finishScan = resolve;
					}),
			)
			.mockResolvedValue(undefined);
		const scanner = useScannerInput({ onScan });
		scanner.onBarcodeScanned("123456789012");
		scanner.onBarcodeScanned("123456789012");
		scanner.onBarcodeScanned("987654321098");
		expect(onScan).toHaveBeenCalledTimes(1);
		finishScan();
		await vi.advanceTimersByTimeAsync(1);
		expect(onScan.mock.calls.map(([code]) => code)).toEqual([
			"123456789012",
			"123456789012",
			"987654321098",
		]);
		expect(scanner.pendingScanCode.value).toBe("");
		expect(scanner.awaitingScanResult.value).toBe(false);
		expect(scanner.searchFromScanner.value).toBe(false);
	});

	it("clears at acceptance and preserves the next partial scan when processing finishes", async () => {
		let searchValue = "123456789012";
		let finishScan!: () => void;
		const clearSearch = vi.fn(() => {
			searchValue = "";
		});
		const focusSearch = vi.fn();
		const scanner = useScannerInput({
			onScan: () =>
				new Promise<void>((resolve) => {
					finishScan = resolve;
				}),
			getSearchInput: () => searchValue,
			clearSearch,
			focusSearch,
		});
		scanner.onBarcodeScanned(searchValue);
		expect(searchValue).toBe("");
		searchValue = "98765";
		finishScan();
		await vi.advanceTimersByTimeAsync(1);
		expect(searchValue).toBe("98765");
		expect(clearSearch).toHaveBeenCalledTimes(1);
		expect(focusSearch).toHaveBeenCalledTimes(1);
	});

	it("uses nonmodal errors and continues the queue after an unexpected failure", async () => {
		const onScan = vi
			.fn()
			.mockRejectedValueOnce(new Error("failed lookup"))
			.mockResolvedValue(undefined);
		const scanner = useScannerInput({ onScan });
		scanner.onBarcodeScanned("BAD-CODE");
		scanner.onBarcodeScanned("GOOD-CODE");
		await vi.advanceTimersByTimeAsync(1);
		expect(onScan).toHaveBeenCalledTimes(2);
		expect(scanner.scanErrorDialog.value).toBe(false);
		expect(scanner.scannerLocked.value).toBe(false);
		expect(scanner.pendingScanCode.value).toBe("");
	});

	it("consumes Enter immediately and cancels the numeric idle detector", async () => {
		let searchValue = "123456789012";
		const onScan = vi.fn();
		const scanner = useScannerInput({
			onScan,
			getSearchInput: () => searchValue,
			clearSearch: () => {
				searchValue = "";
			},
		});
		scanner.handleSearchInput(searchValue);
		const event = {
			preventDefault: vi.fn(),
			stopPropagation: vi.fn(),
		} as any;
		expect(scanner.handleSearchEnter(event, searchValue)).toBe(true);
		await vi.advanceTimersByTimeAsync(200);
		expect(onScan).toHaveBeenCalledTimes(1);
		expect(event.stopPropagation).toHaveBeenCalled();
	});

	it("recognizes a short alphanumeric keyboard scan on Enter", () => {
		let searchValue = "";
		const onScan = vi.fn();
		const scanner = useScannerInput({
			onScan,
			getSearchInput: () => searchValue,
		});
		for (const key of "ABC-123") {
			scanner.handleSearchKeydown({ key } as KeyboardEvent);
			searchValue += key;
			scanner.handleSearchInput(searchValue);
			now += 5;
		}
		expect(scanner.handleSearchEnter(undefined, searchValue)).toBe(true);
		expect(onScan).toHaveBeenCalledWith("ABC-123");
	});
});
