// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick } from "vue";
import mitt from "mitt";
import ItemActionToolbar from "../src/posapp/components/pos/items/ItemActionToolbar.vue";

vi.hoisted(() => {
	Object.assign(window, {
		__: (value: string) => value,
		frappe: { _: (value: string) => value },
	});
});

const Box = defineComponent({
	setup:
		(_, { slots }) =>
		() =>
			h("div", slots.default?.()),
});
const Select = defineComponent({
	props: ["modelValue", "items", "disabled"],
	emits: ["update:modelValue"],
	template:
		'<select :disabled="disabled" :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)"><option v-for="item in items" :key="item">{{ item }}</option></select>',
});
const setup = (enabled = 1) => {
	const bus = mitt();
	const state = {
		options: ["Retail", "Wholesale"],
		selected: "Retail",
		disabled: false,
	};
	bus.on("request_selling_price_list_state", () =>
		bus.emit("selling_price_list_state", state),
	);
	const wrapper = mount(ItemActionToolbar, {
		props: {
			posProfile: { posa_enable_price_list_dropdown: enabled },
			itemsGroup: ["ALL", "Medicine"],
		},
		global: {
			provide: { eventBus: bus },
			components: {
				VCard: Box,
				VRow: Box,
				VCol: Box,
				VBtn: Box,
				VBtnToggle: Box,
				VSelect: Select,
			},
		},
	});
	return { bus, wrapper, state };
};
describe("item toolbar price list", () => {
	it("requests invoice state on mount and routes selection to the invoice", async () => {
		const { bus, wrapper } = setup();
		await nextTick();
		const selected: unknown[] = [];
		bus.on("select_selling_price_list", (value) => selected.push(value));
		await wrapper.findAll("select")[1].setValue("Wholesale");
		expect(selected).toEqual(["Wholesale"]);
		wrapper.unmount();
		expect(bus.all.get("selling_price_list_state")).toHaveLength(0);
	});
	it("reflects invoice restrictions and updated selection", async () => {
		const { bus, wrapper, state } = setup();
		bus.emit("selling_price_list_state", {
			...state,
			selected: "Wholesale",
			disabled: true,
		});
		await nextTick();
		const select = wrapper.findAll("select")[1]
			.element as HTMLSelectElement;
		expect(select.disabled).toBe(true);
		expect(select.value).toBe("Wholesale");
		wrapper.unmount();
	});
	it("prevents selling price changes from purchase selectors", async () => {
		const { bus, wrapper } = setup();
		await wrapper.setProps({ priceListSelectionEnabled: false });
		const selected: unknown[] = [];
		bus.on("select_selling_price_list", (value) => selected.push(value));
		wrapper
			.findAllComponents(Select)[1]
			.vm.$emit("update:modelValue", "Wholesale");
		expect(selected).toEqual([]);
		expect(
			(wrapper.findAll("select")[1].element as HTMLSelectElement)
				.disabled,
		).toBe(true);
		wrapper.unmount();
	});
	it("keeps both equal-width dropdowns visible when the profile checkbox is disabled", () => {
		const { wrapper } = setup(0);
		expect(wrapper.findAll("select")).toHaveLength(2);
		expect(wrapper.findAll(".filter-column").map(column => column.attributes("cols"))).toEqual(["6", "6"]);
		wrapper.unmount();
	});
});
