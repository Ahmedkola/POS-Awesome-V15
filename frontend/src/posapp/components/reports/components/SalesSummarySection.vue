<template>
	<v-row class="dashboard-grid mb-2">
		<v-col cols="12">
			<v-card class="dashboard-card" elevation="2">
				<div class="dashboard-card__header">
					<h2 class="text-subtitle-1 font-weight-bold mb-0">{{ title }}</h2>
					<div class="dashboard-chip-row">
						<v-chip size="small" color="info" variant="tonal">
							{{ rangeLabelPrefix }}: {{ rangeLabel }}
						</v-chip>
						<v-chip
							size="small"
							:color="hasClosingSnapshot ? 'success' : 'warning'"
							variant="tonal"
						>
							{{ hasClosingSnapshot ? closingSnapshotLabel : liveSnapshotLabel }}
						</v-chip>
					</div>
				</div>
				<div class="summary-grid">
					<SummaryMetric
						v-for="metric in metrics"
						:key="metric.key"
						:class="{
							'summary-metric--featured':
								metric.key === 'net_sales' || metric.key === 'actual_cash',
						}"
						:icon="metricIcons[metric.key]"
						:label="metric.label"
						:value="metric.value"
						:value-class="metric.valueClass"
					/>
				</div>
				<div v-if="paymentMethods.length" class="payment-breakdown">
					<div class="summary-metric__label">{{ __("Payment Methods") }}</div>
					<div class="payment-chip-list">
						<v-chip
							v-for="payment in paymentMethods"
							:key="payment.mode_of_payment"
							size="small"
							:color="paymentCategoryColor(payment.category)"
							variant="tonal"
						>
							{{ payment.mode_of_payment }}: {{ formatMoney(payment.amount) }}
						</v-chip>
					</div>
				</div>
			</v-card>
		</v-col>
	</v-row>
</template>

<script setup lang="ts">
import SummaryMetric from "./SummaryMetric.vue";

// Presentation metadata only; values and currency formatting come from the report.
const metricIcons: Record<string, string> = {
	invoice_count: "mdi-receipt-text-outline",
	avg_invoice: "mdi-chart-box-outline",
	opening_cash: "mdi-cash-lock",
	gross_sales: "mdi-cart-outline",
	returns_amount: "mdi-undo-variant",
	discount_amount: "mdi-tag-outline",
	tax_amount: "mdi-percent-outline",
	net_sales: "mdi-chart-line",
	cash_collections: "mdi-cash-multiple",
	card_online_collections: "mdi-credit-card-outline",
	expected_cash: "mdi-calculator-variant-outline",
	actual_cash: "mdi-wallet-outline",
	cash_variance: "mdi-scale-balance",
};

type PaymentMethod = {
	mode_of_payment: string;
	category?: string;
	amount: number;
};

defineProps<{
	title: string;
	rangeLabelPrefix: string;
	rangeLabel: string;
	hasClosingSnapshot: boolean;
	closingSnapshotLabel: string;
	liveSnapshotLabel: string;
	metrics: Array<{ key: string; label: string; value: string; valueClass?: string }>;
	paymentMethods: PaymentMethod[];
	formatMoney: (value: number) => string;
	paymentCategoryColor: (category?: string) => string;
}>();

const __ = (value: string) => (window.__ ? window.__(value) : value);
</script>
