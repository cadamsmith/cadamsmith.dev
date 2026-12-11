/**
 * Content Security Policy for the static build (#232). Pure functions only; the
 * `csp()` integration in src/lib/cspIntegration.ts runs them over `dist/` and writes
 * the result into `dist/_headers`.
 *
 * Every page inlines its CSS and Astro's island/router scripts, so the policy allows
 * them by hash rather than `'unsafe-inline'`. One policy covers the whole site: with
 * View Transitions the first page's policy governs every page swapped in after it, so
 * it has to allow the inline code of all pages.
 */

import { createHash } from 'node:crypto';

export interface InlineHashes {
	scripts: Set<string>;
	styles: Set<string>;
}

// Script types the browser executes. Data blocks (JSON-LD etc.) aren't subject to CSP.
const EXECUTABLE = new Set(['', 'module', 'text/javascript', 'application/javascript']);

const sha256 = (text: string) =>
	`'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

/** Adds the hashes of a page's inline `<script>` and `<style>` elements to `into`. */
export function collectInlineHashes(
	html: string,
	into: InlineHashes = { scripts: new Set(), styles: new Set() }
): InlineHashes {
	for (const [, tag, attrs, body] of html.matchAll(
		/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/gi
	)) {
		if (!body) continue;
		if (tag.toLowerCase() === 'style') {
			into.styles.add(sha256(body));
			continue;
		}
		if (/\ssrc\s*=/i.test(attrs)) continue;
		const type = /\stype\s*=\s*["']?([^"'\s>]*)/i.exec(attrs)?.[1].toLowerCase() ?? '';
		if (EXECUTABLE.has(type)) into.scripts.add(sha256(body));
	}
	return into;
}

/** Sources besides this origin, for the YouTube player that loads on first play. */
export const YOUTUBE = {
	// The iframe API (MusicPlayer) loads its widget script from www.youtube.com.
	script: ['https://www.youtube.com'],
	// MusicPlayer and /songs embed from youtube-nocookie.com.
	frame: ['https://www.youtube-nocookie.com', 'https://www.youtube.com']
};

/** Cloudflare Web Analytics: Pages injects its beacon into every page it serves. */
export const CLOUDFLARE_ANALYTICS = {
	script: ['https://static.cloudflareinsights.com'],
	connect: ['https://cloudflareinsights.com']
};

/** The policy, as one header value. Hashes are sorted so the output is stable. */
export function buildPolicy({ scripts, styles }: InlineHashes): string {
	const sorted = (set: Set<string>) => [...set].sort();
	const directives: [string, ...string[]][] = [
		['default-src', "'self'"],
		[
			'script-src',
			"'self'",
			...sorted(scripts),
			...YOUTUBE.script,
			...CLOUDFLARE_ANALYTICS.script
		],
		['style-src', "'self'", ...sorted(styles)],
		// Inline style="" attributes: icon alignment, Shiki token colours, view
		// transition names. They can't run script, so allowing them is low risk.
		['style-src-attr', "'unsafe-inline'"],
		// The favicon is a data: SVG; YouTube posters are resized at build time.
		['img-src', "'self'", 'data:'],
		['font-src', "'self'"],
		['connect-src', "'self'", ...CLOUDFLARE_ANALYTICS.connect],
		['frame-src', ...YOUTUBE.frame],
		['object-src', "'none'"],
		['base-uri', "'self'"],
		['form-action', "'self'"],
		['frame-ancestors', "'none'"]
	];
	return directives.map((d) => d.join(' ')).join('; ');
}
