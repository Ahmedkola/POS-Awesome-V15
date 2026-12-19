# POS Awesome interface system

The interface uses Material 3 semantic roles with the existing teal identity. The cashier's active sale and checkout action carry the emphasis; navigation, utility actions, surfaces and borders stay quiet.

## Sources and ownership

| Source | Responsibility |
| --- | --- |
| `frontend/src/posapp/styles/theme.css` | Light/dark semantic tokens, typography, spacing, radius, elevation, focus, numeric alignment, tables and overlay styling |
| `frontend/src/posapp/plugins/vuetify.ts` | Vuetify semantic color mappings and shared component defaults; explicit feature settings retain precedence |
| `frontend/src/posapp/composables/core/useTheme.ts` | Theme selection, persistence, system preference and synchronization; never write a separate inline palette |
| `frontend/src/posapp/format.ts` | Shared monetary presentation for the composition API and legacy mixin |
| `frontend/src/posapp/composables/pos/items/useItemDisplay.ts` | Catalog presentation, including POS Profile currency precision |
| `frontend/src/posapp/components/reports/components/reports.css` | Report-specific composition using shared tokens |

Use existing Vuetify components. Extend their shared defaults before adding component CSS. Keep local styles for a component's structure or a meaningful feature state. Do not add another layer of global overrides to solve a local layout problem.

## Foundation

| Role | Light | Dark |
| --- | --- | --- |
| Primary action/selection | `#006D72` | `#75D6D0` |
| Surface | `#FFFFFF` | `#17201F` |
| Workspace | `#F3F7F6` | `#0D1413` |
| Main text | `#172321` | `#EEF5F3` |
| Supporting text | `#52615E` | `#BDC9C6` |
| Border | `#C7D3D0` | `#40514E` |

Use paired `on-*` colors for colored surfaces. Keep error, warning and success colors for states with those meanings. Checkout retains its dedicated green action token. Utility actions use neutral surfaces and borders.

Roboto is packaged locally and works offline; Arabic and system fallbacks remain in the font stack. Body/control text is 14–15px, supporting text 12px, dialog titles 20px. Use regular 400, medium 500 and bold 700 deliberately. Avoid uppercase transformations and arbitrary intermediate font weights in new components.

The spacing scale is 4, 8, 12, 16, 24 and 32px. Radius tokens are 6px for small elements, 8px for controls, 12px for panels, and 16px for dialogs. Ordinary panels are flat. Reserve elevation for menus and dialogs.

Shared controls have a minimum 44px target, increasing to 48px for coarse pointers. Explicit compact cart editors keep their feature layout. Do not hide overflow or shrink text to fit a cash register viewport: keep the sale controls accessible and let data regions scroll. Global minimum control sizes can reduce the number of visible rows on smaller screens; review each terminal's layout in live acceptance testing.

## Input and overlay rules

- Preserve persistent labels, disabled behavior and visible validation messages.
- Keep focus outlines for keyboard targets. Fields use a single focus halo rather than an outline around both the field and its inner input.
- Labels use full opacity; apply disabled opacity at the component level. Focus and error borders must not be overwritten with the neutral border token.
- Currency-prefixed and number inputs align values to the end and use tabular numerals.
- Dialogs, menus and tooltips use the shared `pos-overlay` content class because Vuetify teleports them outside `.posapp`.
- Do not force every overlay descendant to the same text color: that breaks semantic states and text on primary buttons.
- Respect reduced-motion preferences. Do not move catalog cards or cashier buttons on hover.

## Currency contract

`useFormat().formatCurrency` and the legacy mixin delegate to the same display formatter:

```ts
formatCurrency(value)                 // numeric field value; no symbol
formatCurrency(value, 3)              // explicit display precision
formatCurrency(value, currency)       // complete localized monetary label
formatCurrency(value, currency, 3)    // localized label with explicit precision
```

A prefixed input must use the numeric-only form. Never combine a prefixed field with a value that already includes the symbol. Complete labels use locale-aware sign and currency placement, retaining Frappe's currency symbol. Missing offline currency metadata falls back to the currency code. Explicit zero precision is valid; invalid display precision is normalized safely.

The composition API and legacy screens continue to resolve precision from `POS Profile.posa_decimal_precision`, then the existing site default. The purchase payment display resolves its profile precision separately from its existing payment calculation precision. Catalog whole and fractional prices now use the same configured decimal places. Quantity formatting remains independently controlled.

These are display rules. Never parse formatted labels to calculate totals, and never use the display helper to set invoice, stock, tax, discount, exchange-rate, payment or sync values. Print/QZ templates retain their existing invoice-based formatting and values.

## Verification

Run from `frontend`:

```sh
yarn lint
yarn build
yarn test:unit
yarn test:design
# If Playwright's bundled browser is absent and Google Chrome is installed:
POSA_DESIGN_BROWSER=chrome yarn test:design
```

`test:design` serves a fixture that imports the actual Vuetify configuration, theme controller, global CSS, invoice totals, payment summary, cashier action buttons and report metric component. It does not log into Frappe or submit sales. It verifies light/dark presentation at 1440×900 and a touch-enabled 1024×768 viewport, numeric alignment, symbol ownership, disabled and error states, keyboard focus, teleported menus/dialogs, theme switching, and WCAG A/AA checks on the payment dialog. It saves screenshots under ignored `frontend/test-results/` for visual review. The fixture is outside production entry points.

| Area | Coverage in this change |
| --- | --- |
| Item search/cards, customer controls, cart actions | Shared defaults/styles; card and customer source cleanup; currency/keyboard/component regression tests |
| Cart/payment totals and purchase payment | Numeric-only prefixed totals; shared formatter; POS Profile precision; real component browser fixture |
| Shift opening and closing | Shared controls/dialog styling; opening actions lose decorative gradients and shadows; authenticated live review pending |
| Reports/history tables | Shared tables, metrics, spacing and radius; real metric/table fixture and report component tests |
| Gift cards, barcode, cash movement, menus, settings | Shared controls and theme system; gift-card surface cleanup; authenticated live review pending |
| Offline cache/sync, payloads, stock, tax, discounts, UOM, printing/QZ | No data-path edits; linked existing regression suite exercised; physical printer and live transaction acceptance pending |

### Verification record

- Production build, including TypeScript and the Chrome 109 CSS audit, passed during implementation.
- Focused presentation checks: 35 tests passed before the additional catalog precision case.
- Linked flow checks: 75 tests passed, including the offline cashier test that timed out under full-suite load.
- Full unit run: 1,342 passed, 10 failed. Nine failures reproduced on untouched HEAD in an isolated `/tmp` snapshot: customer search (three), item-header action (one), navbar menu expectations (three), a PayView source-style assertion (one), and saved-cart notice dismissal (one). The tenth failure was the offline PIN timeout; it passed in the linked run.
- Catalog precision, item currency, scanner and catalog keyboard checks: 31 tests passed.
- Chrome component fixture: all four light/dark desktop/touch scenarios passed, including actual theme switching and dialog accessibility checks.
- Authenticated end-to-end screen review remains pending by the user's explicit choice. Component fixtures do not certify every live dialog, terminal configuration or peripheral.

Suggested commit: `refactor(ui): unify POS theme, controls and monetary presentation`

## Changed-file inventory

Paths below are relative to the repository root.

| File | Reason |
| --- | --- |
| `docs/ARCHITECTURE.md` | Link future frontend work to the shared design and display contracts |
| `docs/DESIGN_SYSTEM.md` | Document tokens, ownership, implementation rules, coverage, known failures and live acceptance limits |
| `frontend/package.json` | Add the repeatable `test:design` command |
| `frontend/src/posapp/styles/theme.css` | Unify route/overlay controls, type, focus, labels, numeric alignment, surfaces, tables and dark-theme foreground pairs |
| `frontend/src/posapp/plugins/vuetify.ts` | Centralize field, button, icon, card, list, table and overlay defaults |
| `frontend/src/posapp/composables/core/useTheme.ts` | Remove the obsolete inline palette that conflicted with shared tokens |
| `frontend/src/posapp/format.ts` | Deduplicate monetary display formatting, honor zero precision and locale placement, provide safe symbol fallback |
| `frontend/src/posapp/composables/pos/items/useItemDisplay.ts` | Share symbol fallback and consistent catalog decimal precision |
| `frontend/src/posapp/components/pos/customer/Customer.vue` | Remove decorative customer-field shadows and use the shared control radius |
| `frontend/src/posapp/components/pos/items/ItemCard.vue` | Remove card lift, decorative gradient and hover elevation; retain the selection indicator |
| `frontend/src/posapp/components/pos/invoice/InvoiceActionButtons.vue` | Replace competing utility colors/shadows with neutral actions and keep checkout emphasis |
| `frontend/src/posapp/components/pos/payments/InvoiceTotals.vue` | Give the field prefix sole symbol ownership, identify its currency explicitly, remove a blank detail row |
| `frontend/src/posapp/components/pos/purchase/PurchasePaymentDialog.vue` | Reuse monetary display formatting, respect profile display precision, avoid passing currency codes as precision, and inherit the active theme |
| `frontend/src/posapp/components/pos/shift/OpeningDialog.vue` | Replace gradients, shadows and moving/uppercase actions with shared tokens |
| `frontend/src/posapp/components/pos/wallet/GiftCardsView.vue` | Simplify surfaces and use consistent panel radii and sentence-case labels |
| `frontend/src/posapp/components/reports/components/reports.css` | Align metric/panel radius, weight and spacing with the shared system |
| `frontend/tests/cartPaymentVisual.spec.ts` | Update the intentional action hierarchy contract to neutral utilities |
| `frontend/tests/clinicalRetailDesign.spec.ts` | Update the shared design contract to match that hierarchy |
| `frontend/tests/moneyPresentation.spec.ts` | Exercise symbol ownership, precision, locale, offline fallback and catalog display behavior |
| `frontend/playwright.design.config.ts` | Configure isolated browser verification without a Frappe login |
| `frontend/tests/visual/vite.config.ts` | Serve the component fixture without the production CSS extraction side effect |
| `frontend/tests/visual/index.html` | Provide a development-only fixture entry |
| `frontend/tests/visual/main.ts` | Install the actual theme controller, Vuetify and local fonts in the fixture |
| `frontend/tests/visual/Fixture.vue` | Compose real shared POS components and representative control states for review |
| `frontend/tests/visual/design-system.browser.ts` | Verify geometry, currency, focus, states, theme switching and dialog accessibility in Chrome |

## Header, settings and active-sale refinement

The header uses a single `pos-navbar-control` treatment from `theme.css` for navigation, connectivity, system information, cashier, pending invoices, notifications and menu controls. All use the same control-height and radius tokens. The desktop app bar is 64px high. Individual widgets retain their events and state indicators. The alternate Counter Grid header keeps its existing palette through shared control variables.

The default header mark is the existing MDI `mdi-point-of-sale` glyph in a teal container, so it requires no image download. Explicit POS Profile custom branding and logos retain priority. The drawer and menu settings launchers now use the same teal foreground/container pairing instead of a blue gradient.

`components/ui/MoneyAmount.vue` presents an already formatted number and a currency symbol as separate bidi-isolated elements, with baseline alignment and a smaller currency label. It performs no arithmetic. Arabic currency abbreviations follow the amount; other symbols use locale-aware placement. `InvoiceSummary.vue` uses it for the active total and item-discount metadata. The total card uses sentence-case labeling and a quiet surface; the percentage editor has one percent suffix and retains its existing update/validation handlers.

Additional files changed for this refinement:

| File under `frontend/` | Reason |
| --- | --- |
| `src/posapp/components/navbar/NavbarAppBar.vue` | Consistent header geometry, simpler default brand mark, custom-logo preservation, aligned cashier text, keyboard Space activation |
| `src/posapp/components/navbar/NavbarDrawer.vue` | Refined settings icon, shared radius, quiet hover and logical text alignment |
| `src/posapp/components/navbar/NavbarMenu.vue` | Shared header trigger styling and matching settings launcher icon |
| `src/posapp/components/navbar/NavbarInfoGadgets.vue` | Replace independent blue button styling with the shared header control |
| `src/posapp/components/navbar/NotificationBell.vue` | Replace the elevated trigger with the shared header control |
| `src/posapp/components/navbar/StatusIndicator.vue` | Shared trigger geometry, semantic status colors, compact phone label treatment; status logic remains intact |
| `src/posapp/components/ui/MoneyAmount.vue` | Reusable isolated amount/symbol presentation |
| `src/posapp/components/pos/invoice/InvoiceSummary.vue` | Refine total hierarchy and currency alignment; remove repeated percentage adornments |
| `src/posapp/styles/theme.css` | Central header-control styling and alternate-header color variables |
| `tests/visual/HeaderSummaryFixture.vue` | Render the real header, navigation drawer, status, notifications and invoice summary without a Frappe login |
| `tests/visual/main.ts` | Select the header fixture with `?view=header` |
| `tests/visual/header-summary.browser.ts` | Verify header heights, phone overflow, Arabic symbol separation, discount adornments, settings navigation and accessibility in both themes |

This refinement affects presentation only. POS Profile branding, currency, discount permissions and percentage/amount mode remain authoritative. No price, tax, stock, payload, offline-cache, sync or print calculations were changed. Live authenticated screen and physical printer acceptance remain pending as agreed previously.

Refinement verification: 29 focused presentation/settings tests and 55 linked header, status, branding, shortcut and discount tests passed. All eight browser scenarios passed (the original four plus the header/settings/Arabic-total checks in light and dark at 1440px and 390px). Lint, TypeScript, production compilation and the Chrome 109 CSS audit passed. Screenshots are stored in the ignored `frontend/test-results/header-summary.browser.ts-*` folders.
