import { expect, test, type Page } from '@playwright/test';

const PAGES = ['/', '/songs', '/writing/', '/writing/keep-your-bundle-urls/'];

/**
 * Fails the test on console errors, uncaught exceptions and any request that leaves
 * the preview server: third parties (YouTube) may only load after a user action.
 */
function watch(page: Page) {
	const problems: string[] = [];
	page.on('console', (msg) => {
		if (msg.type() === 'error') problems.push(`console: ${msg.text()}`);
	});
	page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
	page.route('**/*', (route) => {
		const url = new URL(route.request().url());
		if (url.hostname === 'localhost') return route.continue();
		problems.push(`external request: ${url.href}`);
		return route.abort();
	});
	return problems;
}

/** Waits until every island on the page has hydrated (Astro drops `ssr` once it has). */
async function expectHydrated(page: Page, islands: string[]) {
	for (const name of islands) {
		const island = page.locator(`astro-island[component-url*="/${name}."]`);
		await expect(island, `${name} island`).toHaveCount(1);
		await expect(island, `${name} hydrated`).not.toHaveAttribute('ssr', {
			timeout: 10_000
		});
	}
}

for (const path of [...PAGES, '/writing/rss.xml', '/writing/tags/']) {
	test(`${path} returns 200`, async ({ request }) => {
		const res = await request.get(path);
		expect(res.status()).toBe(200);
	});
}

test('an unknown path serves the 404 page', async ({ request }) => {
	const res = await request.get('/no-such-page/');
	expect(res.status()).toBe(404);
	expect(await res.text()).toContain('<title>Not found');
});

test('home page islands hydrate without errors or third-party requests', async ({
	page
}) => {
	const problems = watch(page);
	await page.goto('/');
	await expectHydrated(page, [
		'NavBrand',
		'TerminalWidget',
		'MusicPlayer',
		'MoroccoEasterEgg',
		'CommandPalette'
	]);
	expect(problems).toEqual([]);
});

for (const path of PAGES.slice(1)) {
	test(`${path} hydrates without errors or third-party requests`, async ({ page }) => {
		const problems = watch(page);
		await page.goto(path);
		await expectHydrated(page, ['NavBrand', 'CommandPalette']);
		expect(problems).toEqual([]);
	});
}
