<template>
	<span class="money-amount" :class="{ 'money-amount--suffix': symbolFollowsAmount }">
		<bdi v-if="symbol" class="money-amount__symbol">{{ symbol }}</bdi>
		<bdi class="money-amount__value">{{ amount }}</bdi>
	</span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { getNumberLocale } from "../../format";

const props = defineProps<{ amount: string | number; symbol?: string; currency?: string }>();
const symbolFollowsAmount = computed(() => {
	// Arabic currency abbreviations need their own bidi run beside the number.
	if (/[\u0600-\u06ff]/.test(props.symbol || "")) return true;
	if (!props.currency) return false;
	try {
		const parts = new Intl.NumberFormat(getNumberLocale(), {
			style: "currency",
			currency: props.currency,
		}).formatToParts(1);
		return (
			parts.findIndex((part) => part.type === "currency") >
			parts.findIndex((part) => part.type === "integer")
		);
	} catch {
		return false;
	}
});
</script>

<style scoped>
.money-amount {
	display: inline-flex;
	align-items: baseline;
	align-self: flex-start;
	gap: 0.3em;
	direction: ltr;
	unicode-bidi: isolate;
	font-variant-numeric: tabular-nums lining-nums;
	line-height: 1.2;
}
.money-amount--suffix {
	flex-direction: row-reverse;
}
.money-amount__symbol {
	flex: 0 0 auto;
	font-size: 0.6em;
	font-weight: 500;
	color: var(--pos-text-secondary);
}
.money-amount__value {
	white-space: nowrap;
}
</style>
