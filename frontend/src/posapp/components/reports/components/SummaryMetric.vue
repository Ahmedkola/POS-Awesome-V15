<template>
	<div class="summary-metric">
		<div class="summary-metric__heading">
			<div class="summary-metric__label">{{ label }}</div>
			<v-icon v-if="icon" class="summary-metric__icon" size="17" aria-hidden="true">{{ icon }}</v-icon>
		</div>
		<div class="summary-metric__value" :class="valueClass">
			{{ value }}
		</div>
	</div>
</template>

<script setup lang="ts">
defineProps<{
	label: string;
	value: string;
	valueClass?: string;
	icon?: string;
}>();
</script>
