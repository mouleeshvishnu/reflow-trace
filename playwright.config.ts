import { defineConfig } from "@playwright/test";
export default defineConfig({
	testDir: "tests",
	workers: 2,
	projects: [
		{
			name: "chromium",
			use: {
				browserName: "chromium",
				launchOptions: { executablePath: process.env.CHROMIUM_PATH },
			},
		},
		{ name: "firefox", use: { browserName: "firefox" } },
		{ name: "webkit", use: { browserName: "webkit" } },
	],
});
