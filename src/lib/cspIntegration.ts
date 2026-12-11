import type { AstroIntegration } from 'astro';
import { appendFile, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPolicy, collectInlineHashes } from './csp';

// Cloudflare Pages ignores `_headers` lines longer than this.
const MAX_LINE = 2000;

/**
 * Appends a site-wide `Content-Security-Policy-Report-Only` header to `dist/_headers`
 * once the pages are built (#232). Report-only until a preview shows no violations;
 * the other security headers are static, in public/_headers.
 */
export function csp(): AstroIntegration {
	return {
		name: 'csp',
		hooks: {
			'astro:build:done': async ({ dir, logger }) => {
				const root = fileURLToPath(dir);
				const pages = (await readdir(root, { recursive: true })).filter((f) =>
					f.endsWith('.html')
				);
				const hashes = collectInlineHashes('');
				for (const page of pages) {
					collectInlineHashes(await readFile(join(root, page), 'utf8'), hashes);
				}
				const line = `  Content-Security-Policy-Report-Only: ${buildPolicy(hashes)}`;
				if (line.length > MAX_LINE) {
					throw new Error(
						`The CSP header is ${line.length} characters; Cloudflare Pages ignores _headers lines over ${MAX_LINE}.`
					);
				}
				await appendFile(join(root, '_headers'), `\n/*\n${line}\n`);
				logger.info(
					`CSP: ${hashes.scripts.size} script and ${hashes.styles.size} style hashes from ${pages.length} pages, ${line.length} characters`
				);
			}
		}
	};
}
