# Purchase Receipt rate in POS

The POS item information menu now labels its purchase-history row **Last Purchase Receipt Rate** and retrieves the latest submitted, non-return Purchase Receipt for each item in the authorized POS Profile's company. The rate retains the receipt's currency and UOM, with receipt number, supplier and posting date shown below it. History is ordered by posting date, posting time, creation time and item row.

Purchase-order mode continues to use the existing purchase-invoice/supplier-price-list lookup. Receipt history and buying-price history have different cache scope keys; changing mode or POS Profile cannot reuse the other source's rates. Existing company/supplier isolation, delayed-response rejection, offline in-memory fallback and supervisor visibility are preserved.

## Files changed

- `posawesome/posawesome/api/purchase_orders.py`: add the receipt-history endpoint; resolve the authorized profile server-side and use its company.
- `frontend/src/posapp/components/pos/items/ItemsSelector.vue`: select receipt history for POS, existing buying-price lookup for purchase-order mode.
- `frontend/src/posapp/composables/pos/items/useLastBuyingRate.ts`: route requests to the appropriate source and pass the POS Profile for receipt authorization.
- `frontend/src/posapp/composables/pos/items/useRateHistory.ts`: include source/profile in cache and request scope.
- `frontend/src/posapp/composables/pos/items/useItemRateInfo.ts`: label receipt rows correctly, including missing history, while preserving document metadata.
- `frontend/tests/useRateHistory.spec.ts`: verify receipt request parameters and source-switch cache isolation.
- `frontend/tests/useItemRateInfo.spec.ts`, `frontend/tests/itemRateInfoMenu.spec.ts`: verify receipt label, rate, currency, UOM, reference, date and supplier.
- `frontend/tests/itemsSelectorStockWiring.spec.ts`: verify POS/purchase mode selects the correct history source and cashier restrictions remain.
- `posawesome/posawesome/api/test_purchase_orders.py`: execute receipt history SQL against fixtures covering company, supplier, posting-time ordering, draft/return exclusion, missing history and original currency/UOM.

## Verification

- Targeted Vitest: **45 tests passed across five files** (rate info, shared history, menu rendering, selector wiring, loss prevention).
- Python unittest: **12 tests passed** (purchase orders and invoice-history SQL).
- Targeted ESLint: passed.
- Python Ruff critical checks (`E9,F63,F7,F82`): passed.
- `yarn build`: passed, including Vue type checking and Chrome 109 CSS audit. Existing Browserslist/chunk-size warnings remain.
- `git diff --check`: passed.
- Read-only live check on site `pos`: endpoint returns no history for item `FW-FORMAL-42-BRN` / profile `Footwear Oman POS`, matching the Purchase Receipt records. The POS must show **Not available** for this item's receipt rate. No documents were created to manufacture a result.

## Linked features and limits

Sales-invoice history, warehouse cost, pricing rules, UOM calculations, below-cost protection, cart/payment totals, invoice payloads, stock validation, offline invoice queues, printing/QZ and report calculations are unchanged. Receipt rates are historical reference values, not the FIFO cost or an instruction to update the selling price.

The lookup is company-wide, optionally narrowed to the selected supplier; it does not restrict receipts to the POS warehouse. It uses receipt `rate`, not stock `valuation_rate`. Offline history remains limited to values fetched in the current session and scope; missing history is not replaced by a purchase invoice or supplier list price.

Commit: `feat: show last purchase receipt rate in POS item info`
