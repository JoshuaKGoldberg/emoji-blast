import { playwright } from "@vitest/browser-playwright";
import { defineProject } from "vitest/config";

export default defineProject({
	test: {
		browser: {
			enabled: true,
			headless: true,
			instances: [{ browser: "chromium" }],
			provider: playwright(),
			screenshotFailures: false,
		},
		clearMocks: true,
		include: ["src/**/*.test.ts"],
		name: "emoji-blast",
		restoreMocks: true,
		setupFiles: ["console-fail-test/setup"],
	},
});
