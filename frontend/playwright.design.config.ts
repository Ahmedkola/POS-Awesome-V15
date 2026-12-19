import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "./tests/visual",
	testMatch: "**/*.browser.ts",
	workers: 1,
	use: {
		baseURL: "http://127.0.0.1:4178",
		channel:
			process.env.POSA_DESIGN_BROWSER === "chrome" ? "chrome" : undefined,
		screenshot: "only-on-failure",
	},
	webServer: {
		command:
			"node node_modules/vite/bin/vite.js --config tests/visual/vite.config.ts",
		url: "http://127.0.0.1:4178/tests/visual/index.html",
		reuseExistingServer: !process.env.CI,
	},
});
