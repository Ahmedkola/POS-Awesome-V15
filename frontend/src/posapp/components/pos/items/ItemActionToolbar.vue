<template>
	<v-card
		class="cards item-action-toolbar mb-0 mt-3 dynamic-padding"
		:class="{ 'cards--with-mobile-offset': reserveBottomDockSpace }"
	>
		<v-row no-gutters align="center" justify="start" class="toolbar-grid dynamic-spacing-sm">
			<v-col :cols="posProfile.posa_enable_price_list_dropdown !== false ? 6 : 12" class="filter-column toolbar-filter">
				<v-select
					:items="itemsGroup"
					:menu-props="{ location: 'top start', maxHeight: 320, offset: 6 }"
					:label="frappe._('Items Group')"
					density="compact"
					variant="outlined"
					hide-details
					:model-value="modelValue"
					@update:model-value="$emit('update:modelValue', $event)"
				></v-select>
			</v-col>
			<v-col cols="6" class="filter-column toolbar-filter" v-if="posProfile.posa_enable_price_list_dropdown !== false">
				<v-select
					density="compact"
					variant="outlined"
					color="primary"
					:label="frappe._('Price List')"
					hide-details
					:model-value="priceListState.selected || activePriceList || posProfile.selling_price_list"
					:items="priceListOptions"
					:disabled="!priceListSelectionEnabled || priceListState.disabled"
					@update:model-value="selectPriceList"
				></v-select>
			</v-col>
			<v-col cols="12" sm="4" class="dynamic-margin-xs">
				<v-btn-toggle
					:model-value="itemsView"
					@update:model-value="$emit('update:itemsView', $event)"
					color="primary"
					group
					density="compact"
					rounded
					class="view-toggle-btn"
				>
					<v-btn size="small" value="list">{{ __("List") }}</v-btn>
					<v-btn size="small" value="card">{{ __("Card") }}</v-btn>
				</v-btn-toggle>
			</v-col>
			<v-col cols="6" sm="4" class="dynamic-margin-xs">
				<v-btn
					size="small"
					block
					color="warning"
					variant="text"
					@click="$emit('open-offers')"
					class="action-btn-consistent"
				>
					{{ offersCount }} {{ __("Offers") }}
				</v-btn>
			</v-col>
			<v-col cols="6" sm="4" class="dynamic-margin-xs">
				<v-btn
					size="small"
					block
					color="primary"
					variant="text"
					@click="$emit('open-coupons')"
					class="action-btn-consistent"
				>
					{{ couponsCount }} {{ __("Coupons") }}
				</v-btn>
			</v-col>
		</v-row>
	</v-card>
</template>

<script setup>
import { computed, inject, onMounted, onBeforeUnmount, ref } from "vue";

const eventBus = inject("eventBus");
const priceListState = ref({ options: [], selected: "", disabled: true });
const receivePriceListState = (state) => {
	priceListState.value = state;
};
onMounted(() => {
	eventBus?.on("selling_price_list_state", receivePriceListState);
	eventBus?.emit("request_selling_price_list_state");
});
onBeforeUnmount(() => eventBus?.off("selling_price_list_state", receivePriceListState));
const priceListOptions = computed(() => {
	const selected = priceListState.value.selected || props.activePriceList || props.posProfile.selling_price_list;
	return [...new Set([selected, ...priceListState.value.options].filter(Boolean))];
});
const selectPriceList = (value) => {
	if (!props.priceListSelectionEnabled || priceListState.value.disabled) return;
	eventBus?.emit("select_selling_price_list", value);
};
const __ = window.__;
const frappe = window.frappe;

const props = defineProps({
	modelValue: { type: String, default: "ALL" }, // item_group
	itemsGroup: { type: Array, default: () => [] },
	itemsView: { type: String, default: "card" },
	posProfile: { type: Object, required: true },
	activePriceList: { type: String, default: "" },
	offersCount: { type: Number, default: 0 },
	couponsCount: { type: Number, default: 0 },
	reserveBottomDockSpace: { type: Boolean, default: false },
	priceListSelectionEnabled: { type: Boolean, default: true },
});

defineEmits(["update:modelValue", "update:itemsView", "open-offers", "open-coupons"]);
</script>

<style scoped>
.toolbar-grid {
	row-gap: 12px;
}
.filter-column {
	min-width: 0;
	padding-inline: 4px;
}
.filter-column :deep(.v-field) {
	background: var(--pos-input-bg);
	box-shadow: none;
}
.filter-column :deep(.v-select__selection-text) {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.action-btn-consistent {
	height: var(--pos-control-height) !important;
	margin-top: 0 !important;
	padding: var(--pos-space-2) var(--pos-space-3) !important;
	transition: var(--transition-normal) !important;
	border-radius: var(--pos-radius-sm) !important;
	text-transform: none !important;
	font-weight: 600 !important;
}

.action-btn-consistent:hover {
	background-color: rgba(var(--v-theme-primary), 0.1) !important;
	transform: none !important;
}

.view-toggle-btn {
	height: var(--pos-control-height);
	border: 1px solid var(--pos-border-light);
	border-radius: var(--pos-radius-sm);
}

.dynamic-padding {
	padding: var(--dynamic-sm);
}

.dynamic-spacing-sm {
	padding: 4px !important;
}

.cards {
	background-color: var(--pos-card-bg) !important;
	margin-top: var(--dynamic-sm) !important;
	padding: var(--dynamic-sm) !important;
	border: 1px solid var(--pos-border-light);
	border-radius: var(--pos-radius-md) !important;
	box-shadow: none !important;
	position: sticky;
	bottom: 0;
	z-index: 7;
	min-width: 0;
	overflow: visible;
}

.cards--with-mobile-offset {
	margin-bottom: calc(var(--bottom-safe-space) + 6px) !important;
}

@media (max-width: 1099px) {
	.cards {
		position: static;
	}
}

@media (max-width: 768px) {
	.dynamic-padding {
		padding: var(--dynamic-xs);
	}

	.dynamic-spacing-sm {
		padding: var(--dynamic-xs) !important;
	}

	.view-toggle-btn {
		width: 100%;
	}

	.action-btn-consistent {
		padding: var(--dynamic-xs) !important;
		font-size: 0.875rem !important;
		min-height: 42px !important;
	}
}

@media (max-width: 480px) {
	.cards {
		padding: var(--dynamic-xs) !important;
		position: static;
	}
}
</style>

<style scoped>
.toolbar-filter { min-width: 0; padding: 0 4px 6px !important; }
.toolbar-filter :deep(.v-field) {
 border-radius: 9px;
 background: var(--pos-card-bg);
 box-shadow: none !important;
}
.toolbar-filter :deep(.v-field__input) { font-size: 0.875rem; }
.toolbar-filter :deep(input) { min-width: 0; text-overflow: ellipsis; }
.action-btn-consistent { margin-top: 0 !important; }
</style>
