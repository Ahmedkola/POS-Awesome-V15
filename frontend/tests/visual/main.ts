import { createApp } from "vue";
import { createPinia } from "pinia";
import "vuetify/styles";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import "../../src/style.css";
import "../../src/posapp/styles/theme.css";
import vuetify from "../../src/posapp/plugins/vuetify";
import Fixture from "./Fixture.vue";
import HeaderSummaryFixture from "./HeaderSummaryFixture.vue";
import {
	setVuetifyInstance,
	useTheme,
} from "../../src/posapp/composables/core/useTheme";

window.__ = (text: string) => text;
window.frappe = { _: window.__, defaults: { get_default: () => 2 } } as any;
(window as any).get_currency_symbol = (currency: string) =>
	currency === "USD" ? "$" : currency;
const mode = new URLSearchParams(location.search).get("theme") || "light";
setVuetifyInstance(vuetify);
useTheme().setTheme(mode === "dark" ? "dark" : "light");
const app = createApp(
	new URLSearchParams(location.search).get("view") === "header"
		? HeaderSummaryFixture
		: Fixture,
);
app.config.globalProperties.__ = window.__;
app.config.globalProperties.frappe = window.frappe;
app.use(createPinia()).use(vuetify).mount("#app");
