const { test } = require("node:test");
const assert = require("node:assert/strict");
const { installWindowPolicy } = require("../electron/window-policy");

function contents() {
	return {
		setWindowOpenHandler(handler) { this.open = handler; },
		on(event, handler) { this[event] = handler; },
	};
}

test("allows writable blank print windows with isolated browser preferences", () => {
	const parent = contents();
	installWindowPolicy(parent, { openExternal() { assert.fail("Print window must stay in Electron"); } });
	const result = parent.open({ url: "about:blank" });
	assert.equal(result.action, "allow");
	assert.deepEqual(result.overrideBrowserWindowOptions.webPreferences, {
		contextIsolation: true, nodeIntegration: false, sandbox: true,
	});
});

test("external links still open in the browser, including from print windows", () => {
	const external = [];
	const parent = contents();
	installWindowPolicy(parent, { openExternal: (url) => external.push(url) });
	const child = contents();
	parent["did-create-window"]({ webContents: child });
	for (const wc of [parent, child]) {
		assert.deepEqual(wc.open({ url: "https://example.com" }), { action: "deny" });
	}
	assert.deepEqual(external, ["https://example.com", "https://example.com"]);
});
