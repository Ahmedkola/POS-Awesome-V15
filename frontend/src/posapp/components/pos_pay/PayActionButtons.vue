<!-- eslint-disable vue/multi-word-component-names -->
<template>
	<div class="pay-entry-actions">
		<v-row dense>
			<v-col cols="6">
				<v-btn
					block
					size="large"
					color="primary"
					prepend-icon="mdi-check"
					variant="flat"
					@click="$emit('submit')"
					:disabled="disabled || loading"
					:loading="loading"
				>
					{{ __("Submit") }}
				</v-btn>
			</v-col>
			<v-col cols="6">
				<v-btn
					block
					size="large"
					color="success"
					prepend-icon="mdi-printer-outline"
					variant="flat"
					@click="$emit('submit-and-print')"
					:disabled="disabled || loading"
					:loading="loading"
				>
					{{ __("Submit & Print") }}
				</v-btn>
			</v-col>
			<v-col cols="12">
				<v-btn
					block
					size="large"
					color="primary"
					variant="text"
					prepend-icon="mdi-share-variant"
					@click="$emit('share-last-payment')"
					:disabled="disabled || loading || shareLoading"
					:loading="shareLoading"
				>
					{{ __("Share Last Payment") }}
				</v-btn>
			</v-col>
		</v-row>
	</div>
</template>

<script setup>
defineProps({
	loading: Boolean,
	disabled: Boolean,
	shareLoading: Boolean,
});

defineEmits(["submit", "submit-and-print", "share-last-payment"]);
</script>

<style scoped>
.pay-entry-actions {
	flex: 0 0 auto;
	padding: 16px;
	border-block-start: 1px solid var(--pos-border);
	background: var(--pos-card-bg);
}
.pay-entry-actions :deep(.v-btn) {
	min-height: 46px;
	border-radius: 8px;
	font-size: 0.875rem;
	font-weight: 650;
	text-transform: none;
	letter-spacing: normal;
}
.pay-entry-actions :deep(.v-btn__content) {
	white-space: normal;
}
.pay-entry-actions :deep(.v-btn:focus-visible) {
	outline: 3px solid var(--pos-focus-ring);
	outline-offset: 3px;
}
@media (min-width: 960px) and (max-width: 1199px) {
	.pay-entry-actions .v-col-6 {
		flex-basis: 100%;
		max-width: 100%;
	}
}
</style>
