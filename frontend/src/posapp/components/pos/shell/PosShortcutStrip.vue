<template>
	<footer class="pos-shortcut-strip" :aria-label="__('Keyboard shortcuts')" tabindex="0">
		<span v-for="shortcut in shortcuts" :key="shortcut.label" class="pos-shortcut-strip__item">
			<kbd>{{ shortcut.keys }}</kbd>
			<span>{{ __(shortcut.label) }}</span>
		</span>
	</footer>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ rateEditingEnabled: boolean }>();
const __ = window.__ || ((value: string) => value);
const shortcuts = computed(() => [
	{ keys: "↑ ↓", label: "Move between items" },
	{ keys: "Enter", label: props.rateEditingEnabled ? "Add / Qty → Rate → Search" : "Add / Qty → Search" },
	{ keys: "Tab", label: "Next field" },
	{ keys: "F2", label: "Item search" },
	{ keys: "Alt+Q", label: "Quantity" },
	{ keys: "Alt+U", label: "UOM" },
	...(props.rateEditingEnabled ? [{ keys: "Alt+R", label: "Rate" }] : []),
	{ keys: "F9", label: "Payment" },
	{ keys: "F12", label: "Item details" },
	{ keys: "F4", label: "Switch cashier" },
	{ keys: "F8", label: "Lock" },
]);
</script>

<style scoped>
.pos-shortcut-strip {
	position: fixed;
	inset-inline: 0;
	bottom: 0;
	z-index: 21;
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
