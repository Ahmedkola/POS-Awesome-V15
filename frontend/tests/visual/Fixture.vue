<template>
	<v-app class="posapp">
		<v-main>
			<main class="verification-shell">
				<header class="d-flex align-center justify-space-between mb-4">
					<h1 class="text-h5">POS Awesome</h1>
					<v-btn data-test="toggle-theme" variant="text" @click="toggleTheme">Switch theme</v-btn>
					<v-menu>
						<template #activator="{ props }"
							><v-btn v-bind="props" data-test="open-menu" prepend-icon="mdi-dots-horizontal"
								>Actions</v-btn
							></template
						>
						<v-list aria-label="Sale actions"
							><v-list-item
								title="Save sale"
								prepend-icon="mdi-content-save-outline" /><v-list-item
								title="Print receipt"
								prepend-icon="mdi-printer-outline"
						/></v-list>
					</v-menu>
				</header>
				<div class="verification-grid">
					<section aria-labelledby="fields-heading">
						<h2 id="fields-heading" class="text-h6 mb-4">Customer and item controls</h2>
						<v-text-field
							label="Search items"
							prepend-inner-icon="mdi-magnify"
							hide-details
							class="mb-4"
						/>
						<v-select
							label="Warehouse"
							:items="['Main store', 'Back office']"
							model-value="Main store"
							hide-details
							class="mb-4"
						/>
						<v-text-field
							label="Amount"
							prefix="$"
							model-value="1,234.50"
							hide-details
							class="mb-4"
							data-test="amount"
						/>
						<v-text-field
							label="Unavailable"
							model-value="Read only"
							disabled
							hide-details
							class="mb-4"
						/>
						<v-text-field
							label="Quantity"
							model-value="-1"
							:error-messages="['Enter a positive quantity']"
							data-test="invalid"
						/>
						<InvoiceActionButtons :pos_profile="{}" @show-payment="dialog = true" />
					</section>
					<section aria-labelledby="totals-heading">
						<h2 id="totals-heading" class="text-h6 mb-4">Sale and payment totals</h2>
						<InvoiceTotals
							:invoice_doc="invoice"
							display-currency="USD"
							:diff_payment="34.5"
							diff_label="To be paid"
							:currency-symbol="currencySymbol"
							:format-currency="formatMoney"
						/>
						<PaymentSummary
							:invoice_doc="invoice"
							total_payments_display="1,200.00"
							diff_payment_display="34.50"
							diff_label="To be paid"
							:diff-payment="34.5"
							:change_due="0"
							:paid_change="0"
							:credit_change="0"
							:paid_change_rules="[]"
							:currency-symbol="currencySymbol"
							:format-currency="formatMoney"
						/>
					</section>
					<section
						class="verification-report awesome-dashboard-view"
						aria-labelledby="report-heading"
					>
						<h2 id="report-heading" class="text-h6 mb-4">Reports and history</h2>
						<MetricCard
							label="Net sales"
							:value="formatMoney(1234.5, 'USD')"
							icon="mdi-chart-line"
						/>
						<v-table class="mt-4"
							><thead>
								<tr>
									<th scope="col">Invoice</th>
									<th scope="col">Customer</th>
									<th scope="col" class="text-end">Total</th>
								</tr>
							</thead>
							<tbody>
								<tr v-for="n in 3" :key="n">
									<td>INV-000{{ n }}</td>
									<td>Walk-in customer</td>
									<td class="text-end">{{ formatMoney(411.5, "USD") }}</td>
								</tr>
							</tbody></v-table
						>
					</section>
				</div>
				<v-dialog v-model="dialog" max-width="560">
					<v-card>
						<v-card-title class="bg-primary text-white">Complete payment</v-card-title>
						<v-card-text
							><p class="mb-4">Confirm the amount collected from the customer.</p>
							<v-text-field
								label="Collected amount"
								prefix="$"
								model-value="1,234.50"
								hide-details
						/></v-card-text>
						<v-card-actions
							><v-btn variant="text" @click="dialog = false">Cancel</v-btn
							><v-btn color="primary" @click="dialog = false"
								>Confirm payment</v-btn
							></v-card-actions
						>
					</v-card>
				</v-dialog>
			</main>
		</v-main>
	</v-app>
</template>
<script setup lang="ts">
import { ref } from "vue";
import { useTheme } from "../../src/posapp/composables/core/useTheme";
const { toggleTheme } = useTheme();
import { currencySymbol, formatMoney } from "../../src/posapp/format";
import InvoiceTotals from "../../src/posapp/components/pos/payments/InvoiceTotals.vue";
import PaymentSummary from "../../src/posapp/components/pos/payments/PaymentSummary.vue";
import InvoiceActionButtons from "../../src/posapp/components/pos/invoice/InvoiceActionButtons.vue";
import MetricCard from "../../src/posapp/components/reports/components/MetricCard.vue";
import "../../src/posapp/components/reports/components/reports.css";
const dialog = ref(false);
const invoice = {
	currency: "USD",
	net_total: 1200,
	total_taxes_and_charges: 34.5,
	total: 1200,
	grand_total: 1234.5,
	discount_amount: 0,
};
</script>
<style scoped>
.verification-shell {
	max-width: 1440px;
	padding: 24px;
	margin: auto;
}
.verification-grid {
	display: grid;
	grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
	gap: 24px;
}
.verification-grid > section {
	min-width: 0;
	padding: 20px;
	background: var(--pos-card-bg);
	border: 1px solid var(--pos-border-light);
	border-radius: var(--pos-radius-md);
}
.verification-report {
	grid-column: 1 / -1;
}
@media (max-width: 700px) {
	.verification-grid {
		grid-template-columns: minmax(0, 1fr);
	}
	.verification-shell {
		padding: 12px;
	}
}
</style>
