// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import SavedCartRecovery from "../src/posapp/components/pos/invoice/SavedCartRecovery.vue";

describe("saved cart selection", () => {
	it("handles recovery and dismisses the current notice across background refreshes", async () => {
		const recover = vi.fn(),
			refresh = vi.fn();
		const wrapper = mount(SavedCartRecovery, {
			props: {
				candidates: [
					{
						key: "internal-key",
						snapshot: {
							version: 1,
							scope: {} as any,
							saved_at: "2026-11-10T08:00:00Z",
							invoice: {
								customer_name: "Alice",
								currency: "PKR",
								grand_total: 60,
								items: [{}],
							},
						},
					},
				],
				warning: "",
				busy: false,
				hasItems: false,
				onRecover: recover,
				onRefresh: refresh,
			},
			global: {
				components: {
					VSnackbar: defineComponent({
						props: { modelValue: Boolean },
						setup(props, { slots }) {
							return () => (props.modelValue ? h("section", slots.default?.()) : null);
						},
					}),
					VBtn: defineComponent({
						props: ["disabled"],
						setup(props, { slots, attrs }) {
							return () =>
								h(
									"button",
									{ ...attrs, disabled: props.disabled },
									slots.default?.(),
								);
						},
					}),
				},
			},
		});
		expect(wrapper.text()).toContain("Alice");
		expect(wrapper.text()).toContain("PKR 60");
		expect(wrapper.text()).not.toContain("internal-key");
		expect(
			wrapper.findAll("button")[0]!.attributes("disabled"),
			wrapper.html(),
		).toBeUndefined();
		await wrapper.findAll("button")[0]!.trigger("click");
		expect(recover).toHaveBeenCalledWith("internal-key");
		await wrapper.setProps({ hasItems: true });
		expect(
			wrapper.findAll("button")[0]!.attributes("disabled"),
		).toBeDefined();
		await wrapper.findAll("button")[1]!.trigger("click");
		expect(refresh).toHaveBeenCalledOnce();
		await wrapper.setProps({ busy: true });
		expect(
			wrapper
				.findAll("button")
				.every((button) => button.attributes("disabled") !== undefined),
		).toBe(true);

		await wrapper.setProps({ busy: false });
		const dismiss = wrapper.findAll("button").find((button) => button.text() === "Dismiss")!;
		await dismiss.trigger("click");
		expect(wrapper.find('[data-test="restart-cart-recovery"]').exists()).toBe(false);
		await wrapper.setProps({ candidates: [...wrapper.props("candidates")] });
		expect(wrapper.find('[data-test="restart-cart-recovery"]').exists()).toBe(false);
		expect(recover).toHaveBeenCalledOnce();
		expect(refresh).toHaveBeenCalledOnce();

		await wrapper.setProps({ warning: "Another saved cart needs review." });
		expect(wrapper.text()).toContain("Another saved cart needs review.");
	});
});
