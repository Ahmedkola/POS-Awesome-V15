# Oman 80 mm sales receipt setup

This guide configures an ERPNext print format for POS Awesome browser printing
and QZ Tray HTML printing. It does not change application code or tax calculations.

## Scope and compliance review

Use this starter only after review by your accountant, for a VAT-registered
business making immediate OMR retail sales eligible for simplified tax invoices.
It is not a certification of legal compliance.

- Oman Tax Authority guidance permits simplified tax invoices for supplies below
  OMR 500 excluding VAT. Use a full tax invoice when required, including where
  the customer requires one. Do not use this template automatically for larger sales.
- The standard VAT rate is 5%; zero-rated and exempt supplies require their own
  correct tax treatment. Do not apply 5% indiscriminately.
- Display OMR amounts to three decimal places. Accounting must also round VAT
  correctly to the nearest baisa at line-item level; formatting cannot fix the
  underlying calculation.
- Bilingual labels do not translate company names or item descriptions. Maintain
  appropriate Arabic data or an Arabic translation when required.
- This template assumes supply occurs at checkout. Advance payments, separate
  supply dates, returns, foreign-currency invoices, and mixed tax treatments
  require additional review and implementation.
- If the business is not VAT registered, use a sales receipt without a tax-invoice
  heading or VAT charge.
- Fawtara electronic reporting, onboarding, and any prescribed verification QR
  requirements are separate from receipt formatting. Do not substitute a Saudi
  ZATCA QR code or a generic invoice QR for Oman's requirements.

Official references checked on 19 December 2026; verify updates before rollout:

- [Tax Authority taxpayer guidance: simplified invoice eligibility](https://taxoman.gov.om/portal/documents/d/taxportal/vat-taxpayer-guide-related-person-guide-)
- [Tax Authority financial services VAT guide: invoice content, currency and rounding](https://tms.taxoman.gov.om/portal/documents/d/taxportal/financial-services-sector-vat-guide)
- [Tax Authority service-provider FAQ: Fawtara and QR requirements](https://tms.taxoman.gov.om/portal/service-provider-faq)
- [QZ Tray signing and certificate trust](https://qz.io/docs/signing)
- [QZ Tray raw printer driver guidance](https://qz.io/docs/raw)

## 1. Prepare ERPNext

1. Set the company's country to **Oman** and default currency to **OMR**.
2. Enter the legal company name, VAT registration number in **Tax ID**, and
   company address. Ensure the address is selected on the invoice.
3. Configure the appropriate **Sales Taxes and Charges Template** and assign it
   to the POS Profile. Configure item tax treatment where applicable.
4. Verify currency and tax precision, including three decimal places for OMR.
5. Check the submitted invoice's taxes and totals before designing its receipt.

## 2. Create the print format

Open **Print Format → New**:

| Setting | Value |
| --- | --- |
| Name | `Oman POS Receipt 80mm` |
| DocType | `Sales Invoice` |
| Custom Format | Enabled |
| Print Format Type | `Jinja` |
| HTML | The template below |

If the POS Profile enables **Create POS Invoice Instead of Sales Invoice**, use
**POS Invoice** as the DocType instead. Print formats must match the actual document.

## 3. Paste the receipt template

This template displays saved invoice amounts and tax rows. It does not recalculate
VAT. Test it against the installed ERPNext version before live use.

```html
<style>
  @page { size: 80mm auto; margin: 0; }
  .print-format {
    width: 80mm;
    min-height: 0;
    padding: 4mm;
    margin: 0 auto;
    box-sizing: border-box;
    font-family: Arial, "Noto Sans Arabic", sans-serif;
    font-size: 11px;
    line-height: 1.45;
    color: #000;
  }
  .receipt, .receipt * { box-sizing: border-box; }
  .receipt h2 { margin: 0 0 3px; font-size: 15px; }
  .center { text-align: center; }
  .ar { direction: rtl; unicode-bidi: isolate; }
  .rule { border-top: 1px dashed #000; margin: 7px 0; }
  .receipt table {
    width: 100%; border-collapse: collapse; table-layout: fixed;
  }
  .receipt th, .receipt td {
    padding: 3px 1px !important;
    vertical-align: top !important;
    border: 0 !important;
    overflow-wrap: anywhere;
  }
  .receipt th {
    font-size: 10px; border-bottom: 1px solid #000 !important;
  }
  .number { text-align: right; white-space: nowrap; direction: ltr; }
  .muted { font-size: 10px; }
  .total { font-size: 14px; font-weight: bold; border-top: 1px solid #000; }
  .receipt tr { break-inside: avoid; page-break-inside: avoid; }
  @media print {
    html, body { margin: 0 !important; padding: 0 !important; }
    .print-format {
      width: 80mm !important;
      padding: 4mm !important;
      box-shadow: none !important;
    }
  }
</style>

{% macro money(value) -%}
  {{ "%.3f"|format(value or 0) }}
{%- endmacro %}

{% set company_tax_id =
  frappe.db.get_value("Company", doc.company, "tax_id") or ""
%}

<div class="receipt">
  <div class="center">
    <h2>{{ doc.company | e }}</h2>
    {% if doc.company_address_display %}
      <div>{{ doc.company_address_display }}</div>
    {% endif %}
    <div>
      VATIN / <span class="ar">الرقم الضريبي</span><br>
      {{ company_tax_id | e }}
    </div>
    <div class="rule"></div>
    <strong>
      Simplified Tax Invoice<br>
      <span class="ar">فاتورة ضريبية مبسطة</span>
    </strong>
    {% if doc.docstatus != 1 %}
      <div><strong>DRAFT — NOT SUBMITTED</strong></div>
    {% endif %}
  </div>

  <div class="rule"></div>
  <div>
    Invoice / <span class="ar">رقم الفاتورة</span>: {{ doc.name | e }}
  </div>
  <div>
    Issue date / <span class="ar">تاريخ الإصدار</span>:
    {{ doc.posting_date }} {{ doc.posting_time or "" }}
  </div>
  <!-- Immediate POS sales only: supply occurs at checkout. -->
  <div>
    Supply date / <span class="ar">تاريخ التوريد</span>: {{ doc.posting_date }}
  </div>
  {% if doc.is_pos and not doc.outstanding_amount %}
    <div>
      Payment date / <span class="ar">تاريخ السداد</span>: {{ doc.posting_date }}
    </div>
  {% endif %}
  <div>
    Customer / <span class="ar">العميل</span>:
    {{ (doc.customer_name or doc.customer) | e }}
  </div>
  {% if doc.tax_id %}
    <div>Customer VATIN: {{ doc.tax_id | e }}</div>
  {% endif %}
  <div>Currency / <span class="ar">العملة</span>: {{ doc.currency }}</div>
  <div class="rule"></div>

  <table>
    <thead>
      <tr>
        <th style="width:43%; text-align:left;">
          Item / <span class="ar">الصنف</span>
        </th>
        <th style="width:17%;" class="number">
          Qty<br><span class="ar">الكمية</span>
        </th>
        <th style="width:20%;" class="number">Net rate</th>
        <th style="width:20%;" class="number">Net amount</th>
      </tr>
    </thead>
    <tbody>
      {% for item in doc.items %}
        <tr>
          <td>
            {{ (item.item_name or item.item_code) | e }}
            <div class="muted">{{ item.uom | e }}</div>
            {% if item.discount_percentage %}
              <div class="muted">Discount: {{ item.discount_percentage }}%</div>
            {% elif item.discount_amount %}
              <div class="muted">
                Discount/unit: {{ money(item.discount_amount) }}
              </div>
            {% endif %}
          </td>
          <td class="number">{{ item.qty }}</td>
          <td class="number">{{ money(item.net_rate) }}</td>
          <td class="number">{{ money(item.net_amount) }}</td>
        </tr>
      {% endfor %}
    </tbody>
  </table>

  <div class="rule"></div>
  <table>
    <tr>
      <td style="width:70%;">
        Total excluding VAT<br><span class="ar">الإجمالي قبل الضريبة</span>
      </td>
      <td class="number">{{ money(doc.net_total) }}</td>
    </tr>
    {% if doc.discount_amount %}
      <tr>
        <td>
          Additional discount<br><span class="ar">خصم إضافي</span>
          <div class="muted">Included in invoice totals</div>
        </td>
        <td class="number">{{ money(doc.discount_amount) }}</td>
      </tr>
    {% endif %}
    {% for tax in doc.taxes %}
      <tr>
        <td>
          {{ (tax.description or tax.account_head) | striptags | e }}
          {% if tax.charge_type != "Actual" %}({{ tax.rate }}%){% endif %}
        </td>
        <td class="number">
          {{ money(tax.tax_amount_after_discount_amount
                   if tax.tax_amount_after_discount_amount is not none
                   else tax.tax_amount) }}
        </td>
      </tr>
    {% endfor %}
    <tr class="total">
      <td>Total / <span class="ar">الإجمالي</span> ({{ doc.currency }})</td>
      <td class="number">{{ money(doc.grand_total) }}</td>
    </tr>
    {% if doc.rounding_adjustment %}
      <tr>
        <td>Rounding / <span class="ar">التقريب</span></td>
        <td class="number">{{ money(doc.rounding_adjustment) }}</td>
      </tr>
      <tr>
        <td><strong>Payable / <span class="ar">المستحق</span></strong></td>
        <td class="number"><strong>{{ money(doc.rounded_total) }}</strong></td>
      </tr>
    {% endif %}
    {% if doc.outstanding_amount %}
      <tr>
        <td>Outstanding / <span class="ar">المتبقي</span></td>
        <td class="number">{{ money(doc.outstanding_amount) }}</td>
      </tr>
    {% endif %}
  </table>
  <div class="rule"></div>
  <div class="center">
    Thank you for shopping with us<br>
    <span class="ar">شكراً لتسوقكم معنا</span>
  </div>
</div>
```

## 4. Configure the POS Profile

1. Set **Print Format** to `Oman POS Receipt 80mm`.
2. If **Print Format for Online** is populated, select the same format there.
3. Check customer-group print-format rules, which can override the default.
4. Enable **Silent Print** for QZ Tray HTML printing.
5. Disable **Use Raw Receipt Printing**: raw ESC/POS printing uses a different
   built-in layout and ignores this Jinja format.
6. Disable **Open Print in New Tab** for direct printing.
7. Preview letterhead behavior and prevent a duplicate company header. This
   template already includes its own header.

## 5. Configure each cashier computer

1. Install the manufacturer's printer driver and configure 80 mm paper.
2. Print an operating-system test page.
3. Install and run [QZ Tray](https://qz.io/).
4. Open **POS Menu → Settings → Terminal → QZ Tray Setup**.
5. Click **Connect**, then **Refresh Printers**.
6. Select the printer. Optionally choose **Save as POS Profile Default**; this
   changes the shared POS Profile, so account for printer names on other terminals.
7. Use the certificate controls to generate/download the site's certificate and
   configure QZ trust on each computer. Generating a certificate alone does not
   establish trust. Follow the QZ signing documentation linked above.
8. Test with **Submit & Print**. **Submit** alone does not request printing.

The current QZ HTML service defaults to 80 mm width. Printer drivers and browser
settings can still affect margins, scaling, paper feed, and cutting. In browser
printing, use 80 mm paper, disable browser headers/footers, and check 100% scaling.

## 6. Verify before live use

- Print a submitted sale with OMR 10.000 net, OMR 0.500 VAT, and OMR 10.500 total.
- Confirm company legal name, address, and VATIN are present and correct.
- Confirm invoice number, dates, customer, quantities, UOM, discounts, taxes, and
  totals match the submitted invoice.
- Check three-decimal output and tax rounding independently.
- Check long item names, Arabic text, multiple pages, and narrow amount columns.
- Test browser printing and QZ HTML printing on the actual terminal and printer.
- Test applicable inclusive pricing, discounts, zero-rated/exempt items, and
  rounding before permitting those scenarios.
- Confirm the business's simplified-invoice eligibility and Fawtara obligations.

## Offline and implementation notes

Offline sales use a separate local receipt renderer. This ERPNext format does not
configure that renderer or make offline receipts Oman-compliant. Review offline
receipt content and electronic reporting obligations separately before enabling
offline sales for this deployment.

Relevant application sources:

- `frontend/src/posapp/composables/pos/payments/usePaymentPrinting.ts`
- `frontend/src/posapp/utils/paymentPrintFormat.ts`
- `frontend/src/posapp/services/documentPrint.ts`
- `frontend/src/posapp/services/qzTray.ts`
- `frontend/src/posapp/services/rawDocumentPrint.ts`
- `frontend/src/posapp/services/offlineReceiptPrint.ts`
- `frontend/src/posapp/components/navbar/QzTrayDialog.vue`

This guide and its template have not been validated against a live Oman tax
configuration, a Fawtara integration, or physical printer output.
