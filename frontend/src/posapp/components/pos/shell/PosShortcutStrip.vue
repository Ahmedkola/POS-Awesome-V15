<template>
	<component :is="inline ? 'div' : 'footer'" class="pos-shortcut-strip" :class="{ 'pos-shortcut-strip--inline': inline }" :aria-label="__('Keyboard shortcuts')" tabindex="0">
		<span v-for="shortcut in shortcuts" :key="shortcut.label" class="pos-shortcut-strip__item">
			<kbd>{{ shortcut.keys }}</kbd>
			<span>{{ __(shortcut.label) }}</span>
		</span>
	</component>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ rateEditingEnabled: boolean; inline?: boolean }>();
const __ = window.__ || ((value: string) => value);
const shortcuts = computed(() => [
	{ keys: "↑ ↓", label: "Move between items" },
	{ keys: "Enter", label: props.rateEditingEnabled ? "Add / Qty → Rate → Search" : "Add / Qty → Search" },
	{ keys: "Tab", label: "Next field" },
	{ keys: "F2", label: "Item search" },
	{ keys: "F3", label: "Quantity" },
	{ keys: "Alt+U", label: "UOM" },
	...(props.rateEditingEnabled ? [{ keys: "F10", label: "Rate" }] : []),
	{ keys: "F9", label: "Payment" },
	{ keys: "F12", label: "Item details" },
	{ keys: "F4", label: "Switch cashier" },
	{ keys: "F8", label: "Lock" },
]);
</script>

<style scoped>
.pos-shortcut-strip {
	flex: none;
	display: flex;
	align-items: center;
	gap: 16px;
	min-height: 32px;
	padding: 4px max(12px, env(safe-area-inset-left)) calc(4px + env(safe-area-inset-bottom));
	overflow-x: auto;
	border-top: 1px solid var(--pos-border);
	background: var(--pos-surface-raised);
	color: var(--pos-text-secondary);
	font-size: 11px;
	line-height: 20px;
	scrollbar-width: thin;
}

.pos-shortcut-strip__item {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	flex-shrink: 0;
	white-space: nowrap;
}

.pos-shortcut-strip--inline {
	flex: 1 1 0;
	min-width: 100px;
	min-height: 28px;
	gap: 12px;
	padding: 0 8px;
	border-top: 0;
	border-inline-start: 1px solid var(--pos-border);
	background: transparent;
}

kbd {
	padding: 0 4px;
	border: 1px solid var(--pos-border);
	border-radius: 3px;
	background: var(--pos-surface-muted);
	color: var(--pos-text-primary);
	font: inherit;
	font-weight: 600;
}

.pos-shortcut-strip:focus-visible {
	outline: 2px solid rgb(var(--v-theme-primary));
	outline-offset: -2px;
}
</style>
