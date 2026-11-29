/**
 * Astro font provider that serves an installed `@fontsource*` package's own files.
 *
 * Astro's built-in `local` provider has no notion of subsets, so it can't preload just
 * the `latin` file, and the `fontsource` provider downloads from a CDN at build time.
 * This reads the package's `index.css` instead, keeping each subset's unicode-range
 * (Cyrillic etc. still load only when a page needs them) and tagging each face with
 * its subset, so `<Font preload={[{ subset: 'latin' }]} />` works.
 */
import type { FontProvider } from 'astro';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const SUBSET_RE =
	/-(latin-ext|latin|cyrillic-ext|cyrillic|greek-ext|greek|vietnamese|arabic|hebrew)-(?:wght|\d+)-/;

export function fontsourceLocal(pkg: string): FontProvider {
	return {
		name: `fontsource-local:${pkg}`,
		config: { pkg },
		resolveFont({ subsets, styles }) {
			const cssPath = createRequire(import.meta.url).resolve(`${pkg}/index.css`);
			const css = readFileSync(cssPath, 'utf8');
			const fonts = [];
			for (const [, block] of css.matchAll(/@font-face\s*\{([^}]+)\}/g)) {
				const prop = (name: string) =>
					block.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();
				const file = prop('src')?.match(/url\(\.\/([^)]+\.woff2)\)/)?.[1];
				if (!file) continue;
				// Files are named `<family>-<subset>-<weight|wght>-<style>.woff2`; the family
				// name can contain dashes (jetbrains-mono), so match known subset names.
				const subset = file.match(SUBSET_RE)?.[1];
				const style = prop('font-style') ?? 'normal';
				if (!subset || !subsets.includes(subset) || !styles.includes(style as never)) {
					continue;
				}
				fonts.push({
					src: [{ url: resolve(dirname(cssPath), file), format: 'woff2' }],
					weight: prop('font-weight'),
					style,
					unicodeRange: prop('unicode-range')?.split(','),
					meta: { subset }
				});
			}
			// Astro derives the metric-matched fallback (size-adjust etc.) from the first
			// face, so put latin first — measuring e.g. the Arabic subset skews it badly.
			const rank = (s: string) => (s === 'latin' ? 0 : s === 'latin-ext' ? 1 : 2);
			fonts.sort((a, b) => rank(a.meta.subset) - rank(b.meta.subset));
			return { fonts };
		}
	};
}
