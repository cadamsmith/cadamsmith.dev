/**
 * High-FPS page recorder for UX / perf debugging (flicker, FOUT, layout shift, pop-in).
 *
 * Captures every compositor frame via CDP `Page.startScreencast` (up to ~60fps, frames are
 * only emitted when pixels change), plus a Chrome performance trace (open in DevTools →
 * Performance) and web-vitals-ish metrics (CLS sources, LCP, long tasks, paints).
 *
 * Usage:  npm run observe -- [options]
 *   --url <url>          page to load (default http://localhost:4321/ — run `npm run build && npm run preview`)
 *   --scenario <name>    load | scroll | refresh | songs | all (default all)
 *   --out <dir>          output dir (default .observe/<timestamp>)
 *   --width/--height     viewport (default 1280x800)
 *   --mobile             390x844 viewport @2x with touch
 *   --cpu <n>            CPU throttle multiplier (e.g. 4)
 *   --net <profile>      fast4g | slow4g | 3g (default: none)
 *   --browser <b>        chromium (new headless, default) | shell (headless shell) | chrome (installed Chrome)
 *   --headed             show the browser window
 *   --hold <ms>          idle time after load before the scenario ends (default 2500)
 */
import { chromium, type Browser, type CDPSession, type Page } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
	options: {
		url: { type: 'string', default: 'http://localhost:4321/' },
		scenario: { type: 'string', default: 'all' },
		out: { type: 'string' },
		width: { type: 'string', default: '1280' },
		height: { type: 'string', default: '800' },
		mobile: { type: 'boolean', default: false },
		cpu: { type: 'string' },
		net: { type: 'string' },
		browser: { type: 'string', default: 'chromium' },
		headed: { type: 'boolean', default: false },
		hold: { type: 'string', default: '2500' }
	}
});

const NET_PROFILES: Record<string, { latency: number; down: number; up: number }> = {
	fast4g: { latency: 60, down: 9_000_000, up: 1_500_000 },
	slow4g: { latency: 150, down: 1_600_000, up: 750_000 },
	'3g': { latency: 300, down: 750_000, up: 250_000 }
};

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const outRoot = resolve(args.out ?? join('.observe', stamp));
const hold = Number(args.hold);
const baseUrl = new URL(args.url!);

// Injected before any page script: buffers perf entries on window.__observe.
const OBSERVER_SCRIPT = `(() => {
	const log = (window.__observe = { shifts: [], lcp: [], longtasks: [], paints: [], navs: [] });
	const sel = (n) => {
		if (!n || !n.tagName) return String(n && n.nodeName);
		let s = n.tagName.toLowerCase();
		if (n.id) s += '#' + n.id;
		if (n.classList && n.classList.length) s += '.' + [...n.classList].slice(0, 3).join('.');
		return s;
	};
	const obs = (type, fn) => {
		try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true }); } catch {}
	};
	obs('layout-shift', (e) => log.shifts.push({
		t: e.startTime, value: e.value, hadRecentInput: e.hadRecentInput,
		sources: (e.sources || []).map((s) => ({ node: sel(s.node), from: s.previousRect, to: s.currentRect }))
	}));
	obs('largest-contentful-paint', (e) => log.lcp.push({ t: e.startTime, size: e.size, node: sel(e.element), url: e.url }));
	obs('longtask', (e) => log.longtasks.push({ t: e.startTime, duration: e.duration }));
	obs('paint', (e) => log.paints.push({ name: e.name, t: e.startTime }));
	obs('navigation', (e) => log.navs.push(e.toJSON()));
})();`;

type Frame = { file: string; ts: number };

async function startScreencast(cdp: CDPSession, dir: string, frames: Frame[]) {
	mkdirSync(dir, { recursive: true });
	const writes: Promise<void>[] = [];
	cdp.on('Page.screencastFrame', (f) => {
		// Ack immediately — slow acks throttle the frame rate.
		void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
		const file = `${String(frames.length).padStart(5, '0')}.jpg`;
		frames.push({ file, ts: f.metadata.timestamp ?? Date.now() / 1000 });
		writes.push(writeFile(join(dir, file), Buffer.from(f.data, 'base64')));
	});
	await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 });
	return async () => {
		await cdp.send('Page.stopScreencast').catch(() => {});
		await Promise.all(writes);
	};
}

function fpsStats(frames: Frame[]) {
	if (frames.length < 2) return { frames: frames.length };
	const gaps = frames.slice(1).map((f, i) => (f.ts - frames[i].ts) * 1000);
	// "Active" = consecutive frames < 50ms apart, i.e. during motion.
	const active = gaps.filter((g) => g < 50);
	const sorted = [...active].sort((a, b) => a - b);
	const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
	return {
		frames: frames.length,
		durationMs: Math.round((frames.at(-1)!.ts - frames[0].ts) * 1000),
		activeFrames: active.length,
		medianActiveGapMs: Number(median.toFixed(2)),
		activeFps: median ? Number((1000 / median).toFixed(1)) : 0
	};
}

function encodeVideo(dir: string, frames: Frame[]) {
	if (frames.length < 2) return;
	// Variable-frame-rate concat using real timestamps, then resample to 60fps CFR so
	// players/scrubbing behave. Step through frames/ for exact per-frame inspection.
	const lines = frames.map((f, i) => {
		const next = frames[i + 1];
		const dur = next ? Math.max(next.ts - f.ts, 0.001) : 0.5;
		return `file 'frames/${f.file}'\nduration ${dur.toFixed(4)}`;
	});
	lines.push(`file 'frames/${frames.at(-1)!.file}'`);
	writeFileSync(join(dir, 'concat.txt'), lines.join('\n'));
	const r = spawnSync(
		'ffmpeg',
		[
			'-y',
			'-loglevel',
			'error',
			'-f',
			'concat',
			'-safe',
			'0',
			'-i',
			'concat.txt',
			'-vf',
			'fps=60,pad=ceil(iw/2)*2:ceil(ih/2)*2',
			'-c:v',
			'libx264',
			'-pix_fmt',
			'yuv420p',
			'-crf',
			'18',
			'video.mp4'
		],
		{ cwd: dir, encoding: 'utf8' }
	);
	if (r.status !== 0) console.warn(`  ffmpeg failed: ${r.stderr || r.error}`);
}

type Scenario = (page: Page) => Promise<void>;

const scenarios: Record<string, Scenario> = {
	// Cold load, then sit idle so late hydration / font swaps / pop-in are captured.
	load: async (page) => {
		await page.goto(baseUrl.href, { waitUntil: 'load' });
		await page.waitForTimeout(hold);
	},
	// Scroll through the page so client:visible islands hydrate on-camera.
	scroll: async (page) => {
		await page.goto(baseUrl.href, { waitUntil: 'load' });
		await page.waitForTimeout(800);
		const height = await page.evaluate(() => document.documentElement.scrollHeight);
		const vh = page.viewportSize()!.height;
		for (let y = 0; y < height; y += 40) {
			await page.mouse.wheel(0, 40);
			await page.waitForTimeout(16);
		}
		await page.waitForTimeout(hold / 2);
		await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
		await page.waitForTimeout(Math.max(1000, vh));
	},
	// Refresh while scrolled to the bottom: the browser restores the scroll position
	// during load, so the footer and music player paint before islands hydrate.
	refresh: async (page) => {
		await page.goto(baseUrl.href, { waitUntil: 'load' });
		await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
		await page.waitForTimeout(800);
		await page.reload({ waitUntil: 'load' });
		await page.waitForTimeout(hold);
	},
	// Home → /songs → back, to observe view transitions.
	songs: async (page) => {
		await page.goto(baseUrl.href, { waitUntil: 'load' });
		await page.waitForTimeout(800);
		const link = page.locator('a[href$="/songs"], a[href$="/songs/"]').first();
		if (await link.count()) await link.click();
		else await page.goto(new URL('/songs', baseUrl).href);
		await page.waitForLoadState('load');
		await page.waitForTimeout(hold);
		await page.goBack();
		await page.waitForTimeout(hold);
	}
};

async function launch(): Promise<Browser> {
	const headless = !args.headed;
	switch (args.browser) {
		case 'shell':
			return chromium.launch({ headless });
		case 'chrome':
			return chromium.launch({ headless, channel: 'chrome' });
		default:
			return chromium.launch({ headless, channel: 'chromium' });
	}
}

async function run(browser: Browser, name: string) {
	const dir = join(outRoot, name);
	mkdirSync(dir, { recursive: true });
	const viewport = args.mobile
		? { width: 390, height: 844 }
		: { width: Number(args.width), height: Number(args.height) };

	// Fresh context per scenario = cold cache, cold fonts.
	const context = await browser.newContext({
		viewport,
		deviceScaleFactor: args.mobile ? 2 : 1,
		isMobile: args.mobile,
		hasTouch: args.mobile
	});
	await context.addInitScript(OBSERVER_SCRIPT);
	const page = await context.newPage();
	const cdp = await context.newCDPSession(page);

	if (args.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(args.cpu) });
	if (args.net) {
		const p = NET_PROFILES[args.net];
		if (!p) throw new Error(`unknown --net ${args.net}`);
		await cdp.send('Network.enable');
		await cdp.send('Network.emulateNetworkConditions', {
			offline: false,
			latency: p.latency,
			downloadThroughput: p.down / 8,
			uploadThroughput: p.up / 8
		});
	}

	const consoleLog: string[] = [];
	page.on('console', (m) => consoleLog.push(`[${m.type()}] ${m.text()}`));
	page.on('pageerror', (e) => consoleLog.push(`[pageerror] ${e.message}`));

	const frames: Frame[] = [];
	await browser.startTracing(page, {
		path: join(dir, 'trace.json'),
		screenshots: true,
		categories: [
			'devtools.timeline',
			'disabled-by-default-devtools.timeline',
			'disabled-by-default-devtools.timeline.frame',
			'disabled-by-default-devtools.screenshot',
			'blink.user_timing',
			'loading',
			'v8.execute'
		]
	});
	const stopScreencast = await startScreencast(cdp, join(dir, 'frames'), frames);
	const t0 = Date.now() / 1000;

	await scenarios[name](page);

	const metrics = await page.evaluate(() => (window as unknown as { __observe: unknown }).__observe);
	await stopScreencast();
	await browser.stopTracing();
	await context.close();

	const cls = (metrics as { shifts: { value: number; hadRecentInput: boolean }[] }).shifts
		.filter((s) => !s.hadRecentInput)
		.reduce((a, s) => a + s.value, 0);
	const stats = fpsStats(frames);
	const manifest = {
		scenario: name,
		url: baseUrl.href,
		viewport,
		throttle: { cpu: args.cpu ?? null, net: args.net ?? null },
		browser: args.browser,
		stats,
		cls: Number(cls.toFixed(4)),
		// Frame times relative to recording start, to line up with trace/metrics.
		frames: frames.map((f) => ({ file: f.file, tMs: Math.round((f.ts - t0) * 1000) }))
	};
	writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, '\t'));
	writeFileSync(join(dir, 'metrics.json'), JSON.stringify(metrics, null, '\t'));
	writeFileSync(join(dir, 'console.log'), consoleLog.join('\n'));
	encodeVideo(dir, frames);

	console.log(
		`  ${name}: ${stats.frames} frames, active ~${'activeFps' in stats ? stats.activeFps : 0}fps, CLS ${manifest.cls} → ${dir}`
	);
}

const names = args.scenario === 'all' ? Object.keys(scenarios) : args.scenario!.split(',');
for (const n of names) if (!scenarios[n]) throw new Error(`unknown scenario ${n}`);

console.log(`Recording ${baseUrl.href} → ${outRoot}`);
const browser = await launch();
try {
	for (const n of names) await run(browser, n);
} finally {
	await browser.close();
}
