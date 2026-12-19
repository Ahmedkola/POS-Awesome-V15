import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const theme of ["light", "dark"]) {
	for (const width of [1440, 390]) {
		test(`header and sale total ${theme} ${width}`, async ({
			page,
		}, testInfo) => {
			await page.setViewportSize({ width, height: 900 });
			const errors: string[] = [];
			page.on("pageerror", (error) => errors.push(error.message));
			await page.goto(
				`/tests/visual/index.html?view=header&theme=${theme}`,
			);
			await expect(page.locator(".pos-navbar-enhanced")).toBeVisible();
			const heights = await page
				.locator(".pos-navbar-enhanced .pos-navbar-control")
				.evaluateAll((elements) =>
					elements.map((el) =>
						Math.round(el.getBoundingClientRect().height),
					),
				);
			expect(new Set(heights)).toEqual(new Set([44]));
			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth > innerWidth,
				),
			).toBe(false);
			if (width === 1440) {
				const total = page.locator(".summary-hero__amount");
				await expect(total.locator(".money-amount__value")).toHaveText(
					"63.90",
				);
				await expect(total.locator(".money-amount__symbol")).toHaveText(
					"ر.ع.",
				);
				const numberBox = await total
					.locator(".money-amount__value")
					.boundingBox();
				const symbolBox = await total
					.locator(".money-amount__symbol")
					.boundingBox();
				expect(symbolBox!.x).toBeGreaterThan(numberBox!.x);
				await expect(
					page.locator(".summary-hero .v-text-field__suffix"),
				).toHaveText("%");
				await expect(
					page.locator(".summary-hero .v-field__prepend-inner"),
				).toHaveCount(0);
				const results = await new AxeBuilder({ page })
					.include(".pos-navbar-enhanced")
					.include(".summary-hero")
					.withTags(["wcag2a", "wcag2aa"])
					.analyze();
				expect(
					results.violations.map((v) => ({
						id: v.id,
						targets: v.nodes.map((n) => n.target),
					})),
				).toEqual([]);
			}
			await page.screenshot({
				path: testInfo.outputPath(`header-total-${theme}-${width}.png`),
				fullPage: true,
			});
			await page
				.getByRole("button", { name: "Open settings navigation" })
				.click();
			await expect(
				page.locator('[data-test="drawer-footer-action"]'),
			).toBeVisible();
			await page.screenshot({
				path: testInfo.outputPath(`settings-${theme}-${width}.png`),
			});
			expect(errors).toEqual([]);
		});
	}
}
