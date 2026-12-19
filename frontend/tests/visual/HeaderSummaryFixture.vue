<template>
	<v-app class="posapp">
		<NavbarAppBar
			:pos-profile="profile"
			cashier-name="Administrator"
			:pending-invoices="0"
			@nav-click="drawer = !drawer"
		>
			<template #status-indicator><StatusIndicator network-online server-online /></template>
			<template #notification-bell><NotificationBell :notifications="[]" /></template>
			<template #menu
				><v-btn class="pos-navbar-control" variant="text"
					>Menu <v-icon end icon="mdi-menu-down" /></v-btn
			></template>
		</NavbarAppBar>
		<NavbarDrawer
			v-model:drawer="drawer"
			company="Footwear Oman"
			:items="[]"
			:footer-action="{
				text: 'Settings',
				subtitle: 'Offline, terminal, and system controls',
				icon: 'mdi-cog-outline',
			}"
		/>
		<v-main>
			<main class="header-verification">
				<h1 class="text-h6 mb-4">Active sale</h1>
				<InvoiceSummary
					:pos_profile="profile"
					:subtotal="63.9"
					:total_qty="5"
					:total_items_discount_amount="0"
					:additional_discount="0"
					:additional_discount_percentage="0"
					display-currency="OMR"
					:format-currency="formatMoney"
					:format-float="formatMoney"
					:currency-symbol="() => 'ر.ع.'"
					:is-number="() => true"
				/>
				<div class="mt-4">
					<v-btn variant="text" @click="drawer = true">Open settings navigation</v-btn>
				</div>
			</main>
		</v-main>
	</v-app>
</template>
<script setup lang="ts">
import { ref } from "vue";
import NavbarAppBar from "../../src/posapp/components/navbar/NavbarAppBar.vue";
import NavbarDrawer from "../../src/posapp/components/navbar/NavbarDrawer.vue";
import StatusIndicator from "../../src/posapp/components/navbar/StatusIndicator.vue";
import NotificationBell from "../../src/posapp/components/navbar/NotificationBell.vue";
import InvoiceSummary from "../../src/posapp/components/pos/invoice/InvoiceSummary.vue";
import { formatMoney } from "../../src/posapp/format";
const drawer = ref(false);
const profile = {
	name: "Footwear Oman POS",
	currency: "OMR",
	posa_use_percentage_discount: 1,
	posa_allow_user_to_edit_additional_discount: 1,
};
</script>
<style scoped>
.header-verification {
	max-width: 1200px;
	margin: 32px auto;
	padding: 16px;
}
</style>
