// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import DashboardChart from "../src/posapp/components/reports/components/DashboardChart.vue";

const props = {
	title: "Daily sales",
	subtitle: "December",
	formatMoney: (value: number) => `OMR ${value.toFixed(2)}`,
	points: [
		{ label: "Dec 1", value: 100 },
		{ label: "Dec 2", value: -20 },
	],
};
const mountChart = (overrides = {}) =>
	mount(DashboardChart, {
		props: { ...props, ...overrides },
		global: { stubs: { VIcon: true } },
	});
describe("dashboard charts", () => {
	it("shows signed values and updates the readout for keyboard and pointer selection", async () => {
		const wrapper = mountChart();
		const targets = wrapper.findAll('rect[role="button"]');
		await targets[1].trigger("focus");
		expect(wrapper.find(".chart-readout").text()).toContain("OMR -20.00");
		await targets[0].trigger("mouseenter");
		expect(wrapper.find(".chart-readout").text()).toContain("OMR 100.00");
		expect(wrapper.find("table").text()).toContain("OMR -20.00");
		expect(wrapper.find("polyline").attributes("points")).not.toMatch(
			/NaN|Infinity/,
		);
	});
	it("handles empty, zero-only, single-point and negative-only series", () => {
		expect(mountChart({ points: [] }).find(".chart-empty").exists()).toBe(
			true,
		);
		for (const values of [[0], [-20], [0, 0], [-20, -5]]) {
			const wrapper = mountChart({
				kind: "bar",
				points: values.map((value, i) => ({ label: String(i), value })),
			});
			expect(wrapper.html()).not.toMatch(/NaN|Infinity/);
			expect(wrapper.findAll(".chart-bar")).toHaveLength(values.length);
		}
	});
	it("resets selection when the profile or reporting period changes", async () => {
		const wrapper = mountChart();
		await wrapper.findAll('rect[role="button"]')[1].trigger("focus");
		await wrapper.setProps({ points: [{ label: "New period", value: 5 }] });
		expect(wrapper.find(".chart-readout").text()).toContain("OMR 5.00");
	});
});
