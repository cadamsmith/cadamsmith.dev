import { defineConfig, devices } from '@playwright/test';

// Smoke tests against the production build (#233). Run `npm run build` first; the
// tests serve `dist/` with `astro preview`. Files are `*.e2e.ts` so Vitest's default
// `*.test.ts` / `*.spec.ts` pattern doesn't pick them up.
export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	use: {
		baseURL: 'http://localhost:4321',
		// The hero terminal is hidden on narrow screens, so test at desktop width.
		...devices['Desktop Chrome'],
		viewport: { width: 1280, height: 800 }
	},
	webServer: {
		command: 'npm run preview -- --port 4321',
		url: 'http://localhost:4321/',
		reuseExistingServer: !process.env.CI
	}
});
