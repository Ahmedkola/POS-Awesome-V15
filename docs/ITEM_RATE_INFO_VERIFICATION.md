# Item rate information correction

## Summary

The Cost tooltip previously accepted Item.standard_rate = 0 before trying Item.valuation_rate. Both Item fields can be zero even while the POS warehouse has a real stock valuation. Cost now uses a positive BOM unit cost when available, otherwise a positive valuation explicitly scoped to the active POS Profile warehouse. Standard Rate and unscoped Item valuation are no longer tooltip cost fallbacks. Missing or invalid costs show **Cost unavailable**.

Warehouse cost is displayed in company currency per stock UOM. Historical invoice rates retain their own currency, UOM, document, supplier where applicable, and posting date. Supplier price-list fallback rows are explicitly labelled **Supplier Price List**.

## Live site verification

Read-only checks on local site `pos`, POS Profile `Footwear Oman POS`, item `FW-FORMAL-42-BRN`, on 2026-12-17:

| Field | Verified result |
| --- | --- |
| POS warehouse | Footwear Retail - DFO |
| Item Standard Rate | 0 |
| Item valuation rate | 0 |
| Bin valuation rate / corrected tooltip cost | OMR 14.94 / Pair |
| Last Invoice Rate | OMR 24.90 / Pair |
| Latest invoice by posting date/time | ACC-SINV-2026-00001, 2026-12-08 |
| Last Purchase Rate | Not available; no submitted Purchase Invoice history for this item/company |

The original screenshot showed invoice 00002. Invoice sequence/creation order is not necessarily posting-time order. History now orders by posting date and posting time, then creation and item row, so the invoice reference can change while the rate remains 24.90.

A browser harness rendered the actual menu component with data read from the site, at desktop (1440px) and phone (390px) widths. It asserted all three rows, values, source warehouse, invoice reference and missing purchase state. This was an isolated component check, not an authenticated checkout session. Screenshots: [desktop](evidence/item-rate-info/desktop.png), [phone](evidence/item-rate-info/mobile.png).

No accounting, sales, purchase, item-master or stock documents were modified during verification.

## Files changed and reasons

| File | Reason |
| --- | --- |
| `frontend/src/posapp/composables/pos/items/useItemRateInfo.ts` | Resolve scoped warehouse cost, remove Standard Rate fallback, validate finite rates, retain original invoice metadata and distinguish supplier prices. |
| `frontend/src/posapp/components/pos/items/ItemRateInfoMenu.vue` | Render the specific missing-cost message and provide a translation fallback. |
| `frontend/src/posapp/composables/pos/items/useRateHistory.ts` | Share history cache, scope isolation, stale-response rejection, offline fallback and lifecycle cleanup. |
| `frontend/src/posapp/composables/pos/items/useLastInvoiceRate.ts` | Connect customer sales history to the shared scoped loader. |
| `frontend/src/posapp/composables/pos/items/useLastBuyingRate.ts` | Connect supplier buying history to the same loader. |
| `posawesome/posawesome/api/item_fetchers.py` | Include Bin valuation in bulk lookups, weighted group-warehouse valuation, warehouse/currency metadata and stock UOM. Keep existing valuation/sale-floor fields intact. Version the Bin cache key. |
| `posawesome/posawesome/api/invoice_processing/data.py` | Exclude returns and order submitted sales history by actual posting date/time. |
| `posawesome/posawesome/api/purchase_orders.py` | Apply the same date/time ordering and return exclusion to purchase history. |
| `posawesome/posawesome/api/offline_sync/items.py` | Version item snapshots to refresh older cached items with warehouse-cost metadata. Other resources retain their versions. |
| `frontend/tests/useItemRateInfo.spec.ts` | Cost source, currency/UOM, warehouse mismatch, malformed/zero rates, history metadata and supervisor visibility regressions. |
| `frontend/tests/useRateHistory.spec.ts` | Company/customer/supplier isolation, delayed responses, offline caching, invalidation and unmount cleanup. |
| `frontend/tests/itemRateInfoMenu.spec.ts` | Render all three fields, missing cost, supplier-price labels and cashier restrictions. |
| `posawesome/posawesome/api/test_item_fetchers.py` | Leaf/group warehouse valuations, preserved sale-floor fields and cached/uncached cost scope. |
| `posawesome/posawesome/api/test_offline_sync_items.py` | Older item schema triggers a full catalog refresh. |
| `posawesome/posawesome/api/test_purchase_orders.py` | Purchase history company filter, return exclusion and posting-time ordering. |
| `posawesome/posawesome/api/test_rate_history_queries.py` | Execute sales-history SQL against submitted/draft/return/multiple-company fixtures. |
| `docs/ITEM_RATE_INFO_VERIFICATION.md`, `docs/evidence/item-rate-info/` | Record the changes, tests, live findings and visual evidence. |

## Linked features checked

- Item cards and item-table tooltips share the same rate-info resolver and menu.
- POS Profile company, warehouse and company currency govern the new valuation metadata. Group warehouse costs use total stock value / total quantity; nonpositive or missing values are unavailable.
- Supervisor visibility remains enforced by the existing UI contract; cashiers see sales history only.
- Customer/supplier and company switches clear visible history immediately. Late responses cannot restore another scope's values. Requests and debounced work are invalidated when cleared or unmounted.
- Offline history uses only the current scope's in-memory cache. Item sync transports the new fields and negotiates item schema `2026-12-17`; older snapshots safely show unavailable until refreshed. No IndexedDB schema or invoice queue change.
- Existing sale-floor candidate fields and profile policy are preserved. Display-only warehouse cost does not replace trade-price policy or alter below-cost approval behavior.
- No selling prices, pricing rules, discounts, tax, cart totals, payment totals, invoice payloads, stock quantities, sync invoice transformations, browser/QZ receipts or report calculations were changed.

## Verification commands and results

- Frontend targeted ESLint: passed for all changed rate-info source and tests.
- Vitest: **78 tests passed across 11 files**, covering rate info, history, menu rendering, selector wiring, loss prevention, item currency display and dashboard regression tests.
- Python unittest: **28 tests passed** across item fetchers, item offline sync, purchase orders, sales-history SQL and sale-floor profile settings.
- `yarn build`: passed, including `vue-tsc --noEmit`, Vite production output and Chrome 109 CSS audit.
- Python Ruff critical checks (`E9,F63,F7,F82`): passed.
- Full Ruff comparison: legacy files retain **112 existing findings** (110 in item_fetchers.py, one in invoice data.py, one in purchase_orders.py); no new findings compared with their pre-change versions. New backend test file passes full Ruff.
- `git diff --check`: passed.
- Local site read-only assertions: passed for warehouse valuation, original Item valuation preservation, stock UOM, sales history, missing purchase history and old offline-schema refresh response.
- Chromium component checks: passed for all three tooltip fields at desktop/phone widths using actual local-site data.

## Risks / notes

- Existing offline item snapshots require an online item sync before scoped valuation is available. Do not clear pending invoices or local queues to refresh this data.
- A zero or absent valuation is deliberately not presented as a known free cost; it shows unavailable.
- BOM cost remains an estimate from existing BOM data, not an actual posted manufacturing valuation.
- Server cache invalidation/TTL and offline snapshot age still determine freshness; this is not a stock-ledger accounting reconciliation.
- History retains the existing Sales Invoice/Purchase Invoice data sources. This change does not add POS Invoice history support.
- Existing broad Python style findings and Vite chunk-size/Browserslist warnings are outside this fix.

Suggested commit: `fix: show warehouse cost and isolate item rate history`
