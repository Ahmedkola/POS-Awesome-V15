<!-- eslint-disable vue/multi-word-component-names -->
<template>
	<div class="pay-invoice-section">
		<v-row>
			<v-col md="7" cols="12">
				<p>
					<strong>{{ resolvedSectionTitle }}</strong>
				</p>
			</v-col>
			<v-col md="5" cols="12">
				<p v-if="totalSelected" class="golden--text text-end">
					<span>{{ __("Total Selected :") }}</span>
					<span>
						{{ currencySymbol(posProfile.currency) }}
						{{ formatCurrency(totalSelected) }}
					</span>
					<small>({{ selectedCount }} invoice(s))</small>
				</p>
			</v-col>
		</v-row>
		<div class="pay-invoice-filters">
			<v-select
				v-model="internalPosProfileSearch"
				:items="normalizedPosProfiles"
				item-title="label"
				item-value="value"
				:label="__('POS Profile')"
				density="compact"
				variant="outlined"
				hide-details
				clearable
				class="pos-themed-input"
			/>
			<v-select
				v-model="internalCurrencyFilter"
				:items="['ALL', ...currencies]"
				:label="__('Currency')"
				density="compact"
				variant="outlined"
				hide-details
				clearable
				class="pos-themed-input"
			/>
			<v-btn color="primary" variant="flat" prepend-icon="mdi-magnify"
				@click="$emit('search', internalPosProfileSearch)">
				{{ __("Search") }}
			</v-btn>
			<v-btn v-if="selectedCount" color="primary" variant="text"
				@click="$emit('clear-selection')">
				{{ __("Clear selection") }}
			</v-btn>
		</div>
		<div v-if="Object.keys(outstandingByCurrency || {}).length" class="pay-invoice-currencies">
			<span v-for="(data, key) in outstandingByCurrency" :key="key">
				{{ formatCurrency(data.amount) }} {{ data.symbol }} {{ data.party_currency }}
				<span v-if="data.party_currency !== data.invoice_currency">({{ data.invoice_currency }})</span>
			</span>
		</div>

		<v-row v-if="posProfile.posa_allow_reconcile_payments && invoices.length && partyName" class="mb-2">
			<v-col md="4" cols="12" class="pb-1">
				<v-btn
					block
					color="primary"
					theme="dark"
					:loading="autoReconcileLoading"
					:disabled="autoReconcileLoading"
					@click="$emit('auto-reconcile', internalPosProfileSearch)"
				>
					{{ __("Auto Reconcile") }}
				</v-btn>
			</v-col>
			<v-col md="8" cols="12" v-if="autoReconcileSummary">
				<div class="text-caption text-medium-emphasis">
					{{ autoReconcileSummary }}
				</div>
			</v-col>
		</v-row>

		<v-data-table
			:headers="headers"
			:items="filteredInvoices"
			item-key="voucher_no"
			class="elevation-1 mt-0"
			:loading="loading"
			@click:row="(e, { item }) => $emit('select-row', item)"
			:row-props="invoiceRowProps"
		>
			<template v-slot:item.actions="{ item }">
				<v-checkbox
					:model-value="isInvoiceSelected(item)"
					color="primary"
					@click.stop="$emit('select-row', item)"
				>
				</v-checkbox>
			</template>
			<template v-slot:item.invoice_amount="{ item }">
				{{ currencySymbol(item.currency) }}
				{{ formatCurrency(item.invoice_amount) }}
			</template>
			<template v-slot:item.outstanding_amount="{ item }">
				<span class="text-primary"
					>{{
						currencySymbol(item?.currency || posProfile.currency)
					}}
					{{ formatCurrency(item?.outstanding_amount_in_invoice_currency ?? item?.outstanding_amount ?? 0) }}</span
				>
			</template>
		</v-data-table>
		<v-divider></v-divider>
	</div>
</template>

<script setup>
import { computed } from "vue";

const __ = (text) => (window.__ ? window.__(text) : text);

const props = defineProps({
	invoices: Array,
	filteredInvoices: Array,
	posProfile: Object,
	posProfilesList: Array,
	posProfileSearch: String,
	currencyFilter: String,
	currencies: Array,
	outstandingByCurrency: Object,
	totalOutstanding: Number,
	totalSelected: Number,
	selectedCount: Number,
	loading: Boolean,
	autoReconcileLoading: Boolean,
	autoReconcileSummary: String,
	partyName: String,
	sectionTitle: String,
	isInvoiceSelected: Function,
	itemClass: Function,
	currencySymbol: Function,
	formatCurrency: Function,
	headers: Array,
});

const emit = defineEmits([
	"update:posProfileSearch",
	"update:currencyFilter",
	"search",
	"clear-selection",
	"auto-reconcile",
	"select-row",
]);

const internalPosProfileSearch = computed({
	get: () => props.posProfileSearch,
	set: (val) => emit("update:posProfileSearch", val),
});

const internalCurrencyFilter = computed({
	get: () => props.currencyFilter,
	set: (val) => emit("update:currencyFilter", val),
});

const normalizedPosProfiles = computed(() =>
	(props.posProfilesList || [])
		.map((profile) => {
			if (typeof profile === "string") {
				return { label: profile, value: profile };
			}

			const name = typeof profile?.name === "string" ? profile.name.trim() : "";
			if (!name) {
				return null;
			}

			return { label: name, value: name };
		})
		.filter(Boolean),
);

const resolvedSectionTitle = computed(() => props.sectionTitle || __("Invoices"));

const invoiceRowProps = ({ item }) => {
	if (!props.itemClass) {
		return {};
	}
	const rowClass = props.itemClass(item);
	return rowClass ? { class: rowClass } : {};
};
</script>

<style scoped>
.pay-invoice-section { padding-block: 20px; }
.pay-invoice-section > .v-row { margin-block: 0 12px; }
.pay-invoice-filters {
 display: flex;
 flex-wrap: wrap;
 align-items: center;
 gap: 12px;
 margin-block: 16px;
}
.pay-invoice-filters > .v-input { flex: 1 1 180px; min-width: 0; }
.pay-invoice-currencies {
 display: flex;
 flex-wrap: wrap;
 gap: 8px 20px;
 color: var(--pos-text-secondary);
 font-size: 0.8125rem;
 font-variant-numeric: tabular-nums;
}
@media (max-width: 599px) {
 .pay-invoice-filters > .v-input { flex-basis: 100%; }
}
</style>
