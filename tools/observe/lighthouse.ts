/**
 * Lighthouse score check. Runs Lighthouse several times (scores wobble run to run)
 * and reports the median of each category, failing if any is below the threshold.
 *
 * Usage:  npm run lighthouse -- [options]
 *   --url <url>        page to audit (default http://localhost:4321/ — run `npm run build && npm run preview`)
 *   --runs <n>         runs per URL, median reported (default 3)
 *   --desktop          desktop preset instead of Lighthouse's default mobile emulation
 *   --min <score>      fail (exit 1) if any category median is below this (default 90)
 *   --out <dir>        also save each run's JSON report here
 */
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';

const { values: args } = parseArgs({
	options: {
		url: { type: 'string', multiple: true },
		runs: { type: 'string', default: '3' },
		desktop: { type: 'boolean', default: false },
		min: { type: 'string', default: '90' },
		out: { type: 'string' }
	}
});

const urls = args.url ?? ['http://localhost:4321/'];
const runs = Number(args.runs);
const min = Number(args.min);
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'] as const;
const METRICS = {
	FCP: 'first-contentful-paint',
	LCP: 'largest-contentful-paint',
	TBT: 'total-blocking-time',
	CLS: 'cumulative-layout-shift'
} as const;

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

// Use Playwright's Chromium so this works without a system Chrome install.
const chrome = await chromeLauncher.launch({
	chromePath: chromium.executablePath(),
	chromeFlags: ['--headless=new']
});

let failed = false;
try {
	for (const url of urls) {
		const scores: Record<string, number[]> = {};
		const metrics: Record<string, number[]> = {};
		for (let i = 0; i < runs; i++) {
			const result = await lighthouse(
				url,
				{ port: chrome.port, output: 'json', logLevel: 'error' },
				args.desktop ? desktopConfig : undefined
			);
			if (!result) throw new Error(`Lighthouse returned no result for ${url}`);
			const { lhr } = result;
			for (const c of CATEGORIES) (scores[c] ??= []).push((lhr.categories[c]?.score ?? 0) * 100);
			for (const [k, id] of Object.entries(METRICS)) {
				(metrics[k] ??= []).push(lhr.audits[id]?.numericValue ?? NaN);
			}
			if (args.out) {
				mkdirSync(args.out, { recursive: true });
				const name = `${new URL(url).pathname.replace(/\W+/g, '_') || 'root'}-${i + 1}.json`;
				writeFileSync(join(args.out, name), result.report as string);
			}
		}

		console.log(`\n${url}  (${args.desktop ? 'desktop' : 'mobile'}, median of ${runs})`);
		for (const c of CATEGORIES) {
			const m = median(scores[c]);
			const ok = m >= min;
			failed ||= !ok;
			console.log(`  ${ok ? '✓' : '✗'} ${c.padEnd(15)} ${String(Math.round(m)).padStart(3)}`);
		}
		const fmt = (k: string, v: number) => (k === 'CLS' ? v.toFixed(3) : `${Math.round(v)}ms`);
		console.log(
			'    ' + Object.keys(METRICS).map((k) => `${k} ${fmt(k, median(metrics[k]))}`).join('  ')
		);
	}
} finally {
	await chrome.kill();
}

if (failed) {
	console.error(`\nA category median is below ${min}.`);
	process.exit(1);
}
