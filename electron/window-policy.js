function installWindowPolicy(webContents, shell) {
	webContents.setWindowOpenHandler(({ url }) => {
		// Label/receipt printing writes its HTML into a new blank window.
		if (url === "about:blank") {
			return {
				action: "allow",
				overrideBrowserWindowOptions: {
					webPreferences: {
						contextIsolation: true,
						nodeIntegration: false,
						sandbox: true,
					},
				},
			};
		}
		shell.openExternal(url);
		return { action: "deny" };
	});
	webContents.on("did-create-window", (child) => {
		installWindowPolicy(child.webContents, shell);
	});
}

module.exports = { installWindowPolicy };
