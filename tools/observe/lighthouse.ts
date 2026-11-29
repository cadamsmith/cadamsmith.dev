/**
 * Lighthouse score check. Runs Lighthouse several times (scores wobble run to run)
 * and reports the median of each category, failing if any is below the threshold.
 *
 * Usage:  npm run lighthouse -- [options]
 *   --url <url>        page to audit (default http://localhost:4321/ — run `npm run build && npm run preview`)
 *   --runs <n>         runs per URL, median reported (default 3)
 *   --desktop          desktop preset instead of Lighthouse's default mobile emulation
 *   --min <score>      fail (exit 1) if any category median is below this (default 90)
 *   --informational <category>
 *                      report this category but never fail on it (repeatable) — e.g.
 *                      performance on noisy CI runners
 *   --out <dir>        also save each run's JSON report here
 *   --summary <file>   append a Markdown results table to this file (e.g. $GITHUB_STEP_SUMMARY)
 */
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';

const { values: args } = parseArgs({
	options: {
		url: { type: 'string', multiple: true },
		runs: { type: 'string', default: '3' },
		desktop: { type: 'boolean', default: false },
		min: { type: 'string', default: '90' },
		informational: { type: 'string', multiple: true },
		out: { type: 'string' },
		summary: { type: 'string' }
	}
});

const urls = args.url ?? ['http://localhost:4321/'];
const runs = Number(args.runs);
const min = Number(args.min);
const informational = new Set(args.informational ?? []);
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'] as const;
const METRICS = {
	FCP: 'first-contentful-paint',
	LCP: 'largest-contentful-paint',
	TBT: 'total-blocking-time',
	CLS: 'cumulative-layout-shift'
} as const;

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

// Use Playwright's Chromium so this works without a system Chrome install. CI
// runners (Ubuntu 24.04) block the unprivileged user namespaces Chrome's sandbox
// needs, so drop the sandbox there, as Playwright itself does.
const chrome = await chromeLauncher.launch({
	chromePath: chromium.executablePath(),
	chromeFlags: ['--headless=new', ...(process.env.CI ? ['--no-sandbox'] : [])]
});

const fmt = (k: string, v: number) => (k === 'CLS' ? v.toFixed(3) : `${Math.round(v)}ms`);
const rows: string[] = [];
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
				const slug = new URL(url).pathname.replace(/\W+/g, '_').replace(/^_|_$/g, '');
				const name = `${slug || 'root'}-${i + 1}.json`;
				writeFileSync(join(args.out, name), result.report as string);
			}
		}

		console.log(`\n${url}  (${args.desktop ? 'desktop' : 'mobile'}, median of ${runs})`);
		const cells: string[] = [];
		for (const c of CATEGORIES) {
			const m = Math.round(median(scores[c]));
			const ok = m >= min;
			const info = informational.has(c);
			if (!info) failed ||= !ok;
			const mark = ok ? '✓' : info ? '~' : '✗';
			console.log(`  ${mark} ${c.padEnd(15)} ${String(m).padStart(3)}${info ? '  (informational)' : ''}`);
			cells.push(`${ok ? '✅' : info ? '⚠️' : '❌'} ${m}`);
		}
		const vitals = Object.keys(METRICS).map((k) => `${k} ${fmt(k, median(metrics[k]))}`);
		console.log('    ' + vitals.join('  '));
		rows.push(`| \`${new URL(url).pathname}\` | ${cells.join(' | ')} | ${vitals.join(' · ')} |`);
	}
} finally {
	await chrome.kill();
}

if (args.summary) {
	const note = informational.size
		? ` ${[...informational].join(', ')}: informational, doesn't fail the check.`
		: '';
	appendFileSync(
		args.summary,
		[
			`### Lighthouse (${args.desktop ? 'desktop' : 'mobile'}, median of ${runs})`,
			'',
			'| Page | Performance | Accessibility | Best practices | SEO | Lab metrics |',
			'| --- | --- | --- | --- | --- | --- |',
			...rows,
			'',
			`Fails below ${min}.${note}`,
			''
		].join('\n')
	);
}

if (failed) {
	console.error(`\nA category median is below ${min}.`);
	process.exit(1);
}
