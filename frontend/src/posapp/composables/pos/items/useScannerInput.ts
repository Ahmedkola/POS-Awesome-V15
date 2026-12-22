import { ref, onMounted, onUnmounted } from "vue";
import { useToastStore } from "../../../stores/toastStore";
import {
	normalizeScaleBarcodeSettings,
	parseScaleBarcodeSettingsResponse,
	getScaleBarcodePrefix,
	scaleBarcodeMatches,
} from "../../../utils/scaleBarcode.js";
import {
	getScanTimestamp,
	isLikelyKeyboardScan,
	isSearchFieldPrimedForScan,
} from "../../../utils/keyboardScan.js";
import { perfMarkStart, perfMarkEnd } from "../../../utils/perf.js";
import { classifyClipboardScanText } from "./scannerInput/clipboardScan";

declare const frappe: any;
declare const __: (_str: string, _args?: any[]) => string;
declare const onScan: any;

export interface ScannerInputOptions {
	onScan?: (_code: string) => Promise<void> | void;
	getSearchInput?: () => string;
	setSearchInput?: (_val: string) => void;
	clearSearch?: () => void;
	focusSearch?: () => void;
}

export function useScannerInput(options: ScannerInputOptions = {}) {
	// Handlers (Ref-based for lazy binding)
	const onScanHandler = ref(options.onScan || null);
	const getSearchInputHandler = ref(options.getSearchInput || null);
	const setSearchInputHandler = ref(options.setSearchInput || null);
	const clearSearchHandler = ref(options.clearSearch || null);
	const focusSearchHandler = ref(options.focusSearch || null);

	const setScanHandler = (fn: (_code: string) => Promise<void> | void) => {
		onScanHandler.value = fn;
	};
	const setInputHandlers = (handlers: {
		get?: () => string;
		set?: (_val: string) => void;
		clear?: () => void;
		focus?: () => void;
	}) => {
		if (handlers.get) getSearchInputHandler.value = handlers.get;
		if (handlers.set) setSearchInputHandler.value = handlers.set;
		if (handlers.clear) clearSearchHandler.value = handlers.clear;
		if (handlers.focus) focusSearchHandler.value = handlers.focus;
	};

	const toastStore = useToastStore();

	// State
	const scannerLocked = ref(false);
	const cameraScannerActive = ref(false); // To tracked if camera UI is open
	const scanErrorDialog = ref(false);
	const scanErrorMessage = ref("");
	const scanErrorCode = ref("");
	const scanErrorDetails = ref("");
	const pendingScanCode = ref("");
	const awaitingScanResult = ref(false);
	const scaleBarcodeSettings = ref(normalizeScaleBarcodeSettings());
	const scaleBarcodeSettingsLoaded = ref(false);

	const searchFromScanner = ref(false);
	const scanAudioContext = ref<AudioContext | null>(null);
	const scanQueue: string[] = [];
	let processingQueue = false;
	let disposed = false;
	let ownsDocumentScanner = false;

	// Keyboard Scan Detection State
	const keyboardScanBuffer = ref("");
	const keyboardScanTimer = ref<any>(null);
	const keyboardScanLastTime = ref(-1);
	const keyboardScanStartTime = ref(-1);
	const keyboardScanPendingValue = ref("");

	// Config
	const keyboardScanMinLength = 12;
	const keyboardScanMaxInterval = 45;
	const keyboardScanMaxDuration = 250;
	const keyboardScanProcessingDelay = 100;

	// --- Audio ---
	const ensureScanAudioContext = () => {
		if (typeof window === "undefined") return null;
		if (!scanAudioContext.value) {
			const AudioContextClass =
				(window as any).AudioContext ||
				(window as any).webkitAudioContext;
			if (!AudioContextClass) return null;
			scanAudioContext.value = new AudioContextClass();
		}
		if (scanAudioContext.value?.state === "suspended") {
			scanAudioContext.value.resume().catch(() => {});
		}
		return scanAudioContext.value;
	};

	const playScanTone = (type: "success" | "error" = "success") => {
		if (typeof window === "undefined") return;
		try {
			const ctx = ensureScanAudioContext();
			if (!ctx) {
				if (typeof frappe !== "undefined" && frappe.utils?.play_sound) {
					frappe.utils.play_sound(
						type === "success" ? "submit" : "error",
					);
				}
				return;
			}
			const now = ctx.currentTime;
			const duration = type === "success" ? 0.16 : 0.35;
			const oscillator = ctx.createOscillator();
			const gainNode = ctx.createGain();
			oscillator.type = "sine";
			oscillator.frequency.value = type === "success" ? 880 : 220;
			gainNode.gain.setValueAtTime(type === "success" ? 0.18 : 0.28, now);
			gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);
			oscillator.connect(gainNode);
			gainNode.connect(ctx.destination);
			oscillator.start(now);
			oscillator.stop(now + duration);
		} catch (error) {
			console.warn("Scan tone playback failed:", error);
			if (typeof frappe !== "undefined" && frappe.utils?.play_sound) {
				frappe.utils.play_sound(
					type === "success" ? "submit" : "error",
				);
			}
		}
	};

	// --- Error Handling ---
	const showScanError = (
		options: { message?: string; code?: string; details?: string } = {},
	) => {
		scanErrorMessage.value =
			options.message || __("Unable to add scanned item.");
		scanErrorCode.value = options.code || "";
		scanErrorDetails.value = options.details || "";

		awaitingScanResult.value = false;
		searchFromScanner.value = false;
		// A rejected scan must not capture focus or block the next barcode.
		scanErrorDialog.value = false;
		scannerLocked.value = false;
		toastStore.show({
			title: scanErrorMessage.value,
			detail: [scanErrorCode.value, scanErrorDetails.value]
				.filter(Boolean)
				.join(" — "),
			color: "error",
		});

		playScanTone("error");

		if (typeof frappe !== "undefined" && frappe.show_alert) {
			frappe.show_alert(
				{ message: scanErrorMessage.value, indicator: "red" },
				5,
			);
		}
	};

	const handleScanPipelineError = (error: any, code = "") => {
		const normalizedCode = code || pendingScanCode.value || "";
		console.error("Unexpected barcode processing error:", error);
		const details =
			error && typeof error.message === "string" && error.message.trim()
				? error.message
				: __("Please try again or enter the item manually.");

		showScanError({
			message: __("Unable to add scanned item."),
			code: normalizedCode,
			details,
		});
	};

	const acknowledgeScanError = () => {
		scanErrorDialog.value = false;
		scannerLocked.value = false;
		scanErrorMessage.value = "";
		scanErrorCode.value = "";
		scanErrorDetails.value = "";
		pendingScanCode.value = "";
		awaitingScanResult.value = false;

		if (clearSearchHandler.value) clearSearchHandler.value();
		if (focusSearchHandler.value) focusSearchHandler.value();
	};

	// --- onScan Integration ---
	const initScanner = () => {
		try {
			if ((document as any)._scannerAttached) return;

			// Assuming onScan is globally loaded script
			if (typeof onScan !== "undefined") {
				onScan.attachTo(document, {
					suffixKeyCodes: [13],
					// The search field owns its keys, Enter and idle fallback.
					// Do not detect the same physical scan again at document level.
					onKeyDetect: (_key: number, event: KeyboardEvent) =>
						!event.defaultPrevented &&
						!(event.target as Element)?.closest?.(
							'[data-pos-keyboard-target="item-search"]',
						),
					onScan: function (sCode: string) {
						if (scannerLocked.value) {
							playScanTone("error");
							return;
						}
						triggerOnScan(sCode);
					},
				});
				(document as any)._scannerAttached = true;
				ownsDocumentScanner = true;
			}
		} catch (error: any) {
			console.warn("Scanner initialization error:", error.message);
		}
	};

	const triggerOnScan = (code: string) => onBarcodeScanned(code);

	// --- Scale Barcode Settings ---
	const updateScaleBarcodeSettings = (settings: any) => {
		const normalized = normalizeScaleBarcodeSettings(settings);
		scaleBarcodeSettings.value = {
			...scaleBarcodeSettings.value,
			...normalized,
		};
		scaleBarcodeSettingsLoaded.value = true;
		return scaleBarcodeSettings.value;
	};

	const ensureScaleBarcodeSettings = async (force = false) => {
		if (!force && scaleBarcodeSettingsLoaded.value) {
			return scaleBarcodeSettings.value;
		}

		try {
			const res = await frappe.call({
				method: "posawesome.posawesome.api.items.parse_scale_barcode",
				args: { barcode: "" },
			});
			const settings = parseScaleBarcodeSettingsResponse(res);
			if (settings) {
				updateScaleBarcodeSettings(settings);
			} else {
				scaleBarcodeSettings.value = normalizeScaleBarcodeSettings();
				scaleBarcodeSettingsLoaded.value = true;
			}
		} catch (error) {
			console.error("Failed to load scale barcode settings", error);
			scaleBarcodeSettings.value = normalizeScaleBarcodeSettings();
			scaleBarcodeSettingsLoaded.value = true;
		}
		return scaleBarcodeSettings.value;
	};

	// --- Main Scan Handler ---
	const drainScanQueue = async () => {
		if (processingQueue || disposed) return;
		processingQueue = true;
		try {
			while (scanQueue.length && !disposed) {
				const code = scanQueue.shift()!;
				const mark = perfMarkStart("pos:scan-handler");
				pendingScanCode.value = code;
				searchFromScanner.value = true;
				awaitingScanResult.value = true;
				try {
					await onScanHandler.value?.(code);
				} catch (error) {
					handleScanPipelineError(error, code);
				} finally {
					pendingScanCode.value = "";
					searchFromScanner.value = false;
					awaitingScanResult.value = false;
					perfMarkEnd("pos:scan-handler", mark);
				}
			}
		} finally {
			processingQueue = false;
		}
	};

	const onBarcodeScanned = (scannedCode: string) => {
		resetKeyboardScanDetection();
		const code = String(scannedCode || "").trim();
		if (!code || disposed) return;
		// Every completed scan is a transaction, including repeated barcodes.
		scanQueue.push(code);
		// Release the field immediately; asynchronous completion must never clear
		// the next barcode or a manually typed query.
		clearSearchHandler.value?.();
		focusSearchHandler.value?.();
		void drainScanQueue();
	};

	const handleSearchEnter = (
		event: KeyboardEvent | undefined,
		code: string,
		exactMatch = false,
	) => {
		if (event?.shiftKey || event?.isComposing || event?.repeat)
			return false;
		const duration = getScanTimestamp() - keyboardScanStartTime.value;
		const rapidScan =
			keyboardScanBuffer.value === code &&
			code.length >= 6 &&
			keyboardScanStartTime.value >= 0 &&
			duration <= keyboardScanMaxDuration &&
			duration / code.length <= keyboardScanMaxInterval;
		if (!code || (!exactMatch && !/^\d{12,}$/.test(code) && !rapidScan))
			return false;
		event?.preventDefault?.();
		event?.stopPropagation?.();
		onBarcodeScanned(code);
		return true;
	};

	// --- Keyboard Scan Detection ---
	const resetKeyboardScanDetection = () => {
		if (keyboardScanTimer.value) {
			clearTimeout(keyboardScanTimer.value);
			keyboardScanTimer.value = null;
		}
		keyboardScanBuffer.value = "";
		keyboardScanLastTime.value = -1;
		keyboardScanStartTime.value = -1;
		keyboardScanPendingValue.value = "";
	};

	const evaluateKeyboardScan = (currentInput: string) => {
		if (keyboardScanTimer.value) {
			clearTimeout(keyboardScanTimer.value);
			keyboardScanTimer.value = null;
		}

		const code = (
			keyboardScanPendingValue.value ||
			currentInput ||
			""
		).trim();
		const now = getScanTimestamp();
		const duration =
			keyboardScanStartTime.value >= 0
				? now - keyboardScanStartTime.value
				: 0;

		if (
			isLikelyKeyboardScan({
				code,
				duration,
				minLength: keyboardScanMinLength,
				maxDuration: keyboardScanMaxDuration,
				maxInterval: keyboardScanMaxInterval,
			})
		) {
			resetKeyboardScanDetection();
			if (code) {
				onBarcodeScanned(code);
			}
			return true; // Detected
		}
		resetKeyboardScanDetection();
		return false;
	};

	const handleSearchKeydown = (event: KeyboardEvent) => {
		if (!event) return;
		const key = event.key || "";

		// Pass-through navigation keys
		if (key === "ArrowDown" || key === "ArrowUp") return false;
		if (key === "Enter" || key === "Escape") return false;

		// Reset on modifiers
		if (event.metaKey || event.ctrlKey || event.altKey) {
			resetKeyboardScanDetection();
			return false;
		}

		// Track printable keys without preventing normal search-field input.
		if (key.length !== 1 || /\s/.test(key)) {
			resetKeyboardScanDetection();
			return false;
		}

		const currentVal = getSearchInputHandler.value
			? (getSearchInputHandler.value as any)()
			: "";
		if (currentVal && !keyboardScanBuffer.value) {
			resetKeyboardScanDetection();
			return false;
		}

		const now = getScanTimestamp();
		if (
			keyboardScanLastTime.value >= 0 &&
			now - keyboardScanLastTime.value > keyboardScanMaxInterval
		) {
			// Gap too long, reset but start new buffer
			keyboardScanBuffer.value = "";
			keyboardScanStartTime.value = now;
		}

		if (!keyboardScanBuffer.value) {
			keyboardScanStartTime.value = now;
		}

		keyboardScanBuffer.value += key;
		keyboardScanLastTime.value = now;

		if (keyboardScanTimer.value) clearTimeout(keyboardScanTimer.value);

		if (keyboardScanBuffer.value.length < keyboardScanMinLength) {
			return true;
		}

		// Schedule evaluation
		keyboardScanTimer.value = setTimeout(() => {
			evaluateKeyboardScan(
				getSearchInputHandler.value
					? (getSearchInputHandler.value as any)()
					: "",
			);
		}, keyboardScanProcessingDelay);

		return true;
	};

	const handleSearchInput = (value: string) => {
		const currentValue = String(value || "").trim();
		if (!currentValue) {
			resetKeyboardScanDetection();
			return false;
		}

		const now = getScanTimestamp();
		const previousValue = keyboardScanPendingValue.value || "";
		const isAppend =
			!previousValue ||
			(currentValue.length >= previousValue.length &&
				currentValue.startsWith(previousValue));

		if (keyboardScanStartTime.value < 0 || !isAppend) {
			keyboardScanStartTime.value = now;
		}

		keyboardScanBuffer.value = currentValue;
		keyboardScanPendingValue.value = currentValue;
		keyboardScanLastTime.value = now;

		if (keyboardScanTimer.value) {
			clearTimeout(keyboardScanTimer.value);
		}

		// Track all printable input for Enter-terminated scans, including the
		// first character injected by type-to-search. Only numeric input uses
		// the legacy idle fallback; ordinary text still waits for Enter.
		if (
			!isSearchFieldPrimedForScan(currentValue) ||
			currentValue.length < keyboardScanMinLength
		) {
			keyboardScanTimer.value = null;
			return false;
		}

		keyboardScanTimer.value = setTimeout(() => {
			const latestValue =
				(getSearchInputHandler.value
					? (getSearchInputHandler.value as any)()
					: currentValue
				)
					?.toString?.()
					?.trim?.() || "";

			if (!latestValue || latestValue !== currentValue) {
				return;
			}

			// Virtual scanners (for example AHK-based tools) often populate the
			// field without reliable key timing, so fall back to idle-value detection.
			resetKeyboardScanDetection();
			onBarcodeScanned(latestValue);
		}, keyboardScanProcessingDelay);

		return currentValue.length >= keyboardScanMinLength;
	};

	const handleSearchPaste = (event: ClipboardEvent) => {
		if (!event?.clipboardData) return;
		const pastedText = event.clipboardData.getData("text");
		if (!pastedText) return;

		const pasteScan = classifyClipboardScanText(
			pastedText,
			keyboardScanMinLength,
		);
		if (pasteScan.shouldPreventDefault) {
			event.preventDefault();
		}

		if (pasteScan.shouldScan) {
			onBarcodeScanned(pasteScan.sanitizedText);
		}
	};

	// Lifecycle
	onMounted(() => {
		initScanner();
	});

	onUnmounted(() => {
		disposed = true;
		scanQueue.length = 0;
		resetKeyboardScanDetection();
		if (scanAudioContext.value) {
			scanAudioContext.value.close().catch(() => {});
		}
		if (
			ownsDocumentScanner &&
			(document as any)._scannerAttached &&
			typeof onScan !== "undefined"
		) {
			try {
				onScan.detachFrom(document);
				(document as any)._scannerAttached = false;
			} catch (error: any) {
				console.warn("Scanner detach error:", error.message);
			}
		}
	});

	return {
		// State
		scannerLocked,
		scanErrorDialog,
		scanErrorMessage,
		scanErrorCode,
		scanErrorDetails,
		pendingScanCode,
		awaitingScanResult,
		searchFromScanner,
		cameraScannerActive,
		scaleBarcodeSettings,

		// Methods
		playScanTone,
		showScanError,
		acknowledgeScanError,
		onBarcodeScanned, // Call this when a code is detected
		triggerOnScan,
		ensureScaleBarcodeSettings,
		updateScaleBarcodeSettings,
		handleSearchEnter,
		handleSearchKeydown,
		handleSearchInput,
		handleSearchPaste,
		handleScanPipelineError,
		resetKeyboardScanDetection,

		// Utils exposed
		getScaleBarcodePrefix: () =>
			getScaleBarcodePrefix(scaleBarcodeSettings.value),
		scaleBarcodeMatches: (_val: string) =>
			scaleBarcodeMatches(scaleBarcodeSettings.value, _val),
		setScanHandler,
		setInputHandlers,
	};
}
