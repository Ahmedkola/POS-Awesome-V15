import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const theme of ["light", "dark"]) {
	for (const viewport of [
		{ width: 1440, height: 900 },
		{ width: 1024, height: 768 },
	]) {
		test(`${theme} components at ${viewport.width}px`, async ({
			browser,
		}, testInfo) => {
			const context = await browser.newContext({
				viewport,
				hasTouch: viewport.width === 1024,
				isMobile: viewport.width === 1024,
			});
			const page = await context.newPage();
			const errors: string[] = [];
			page.on("pageerror", (error) => errors.push(error.message));
			await page.goto(`/tests/visual/index.html?theme=${theme}`);
			await expect(
				page.getByRole("heading", { name: "Sale and payment totals" }),
			).toBeVisible();
			await expect(
				page.locator(".invoice-totals-grid input").first(),
			).toHaveValue("1,200.00");
			await expect(
				page
					.locator(".invoice-totals-grid .v-text-field__prefix")
					.first(),
			).toHaveText("$");
			const horizontalOverflow = await page.evaluate(
				() => document.documentElement.scrollWidth > innerWidth,
			);
			expect(horizontalOverflow).toBe(false);
			const input = page.locator('[data-test="amount"] input');
			await input.focus();
			await expect(input).toBeFocused();
			await expect(
				page.locator('[data-test="amount"] .v-field__outline'),
			).toHaveCSS(
				"color",
				theme === "dark" ? "rgb(117, 214, 208)" : "rgb(11, 122, 117)",
			);
			await expect(input).toHaveCSS("text-align", "end");
			await expect(page.getByLabel("Unavailable")).toBeDisabled();
			await expect(
				page.locator('[data-test="invalid"] .v-field__outline'),
			).toHaveCSS(
				"color",
				theme === "dark" ? "rgb(255, 180, 171)" : "rgb(179, 38, 30)",
			);
			await page.screenshot({
				path: testInfo.outputPath(`${theme}-${viewport.width}.png`),
				fullPage: true,
			});
			await page.getByTestId("invoice-action-pay").click();
			const dialog = page.getByRole("dialog");
			await expect(dialog).toBeVisible();
			// Inspect the settled surface, not a translucent dialog enter frame.
			await page.evaluate(async () => {
				await Promise.all(
					document
						.getAnimations()
						.filter(
							(animation) =>
								animation.effect?.getComputedTiming()
									.iterations !== Infinity,
						)
						.map((animation) => animation.finished.catch(() => {})),
				);
			});
			await expect(dialog.locator(".v-card")).toHaveCSS(
				"font-family",
				/Roboto/,
			);
			await expect(dialog.locator(".v-text-field__prefix")).toHaveText(
				"$",
			);
			await page.screenshot({
				path: testInfo.outputPath(
					`${theme}-${viewport.width}-dialog.png`,
				),
			});
			const accessibility = await new AxeBuilder({ page })
				.include(".v-dialog")
				.withTags(["wcag2a", "wcag2aa"])
				.analyze();
			expect(
				accessibility.violations.map(({ id, nodes }) => ({
					id,
					targets: nodes.map((n) => n.target),
				})),
			).toEqual([]);
			await dialog
				.getByRole("button", { name: "Cancel", exact: true })
				.click();
			await page.locator('[data-test="open-menu"]').click();
			await expect(
				page.locator(".v-overlay--active .v-list"),
			).toBeVisible();
			await expect(page.locator(".v-overlay--active .v-list")).toHaveCSS(
				"font-family",
				/Roboto/,
			);
			await page.keyboard.press("Escape");
			await page.locator('[data-test="toggle-theme"]').click();
			const nextTheme = theme === "light" ? "dark" : "light";
			await expect(page.locator("html")).toHaveAttribute(
				"data-theme",
				nextTheme,
			);
			await expect(page.locator(".v-application")).toHaveClass(
				new RegExp(`v-theme--${nextTheme}`),
			);
			expect(errors).toEqual([]);
			await context.close();
		});
	}
}
