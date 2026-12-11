import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import sitemap from '@astrojs/sitemap';
import Icons from 'unplugin-icons/vite';
import { fontsourceLocal } from './src/lib/fonts/fontsourceLocal';
import { siteCodeTheme } from './src/writing/shikiTheme';
import { codeTransformers } from './src/writing/shikiTransformers';
import { satteri } from '@astrojs/markdown-satteri';
import { headingAnchors } from './src/writing/headingAnchors';
import { csp } from './src/lib/cspIntegration';

export default defineConfig({
	// Absolute base for the sitemap, canonical URLs and Open Graph tags. PR previews
	// build with it too, so their sitemap lists production URLs.
	site: 'https://cadamsmith.dev',
	// csp() hashes the built pages' inline code into a report-only CSP in _headers (#232).
	integrations: [svelte(), sitemap({ filter: (page) => !page.includes('/404') }), csp()],
	output: 'static',
	// Code blocks in posts: the site's palette, filename captions, line highlights,
	// diff lines and a copy button (#241). See src/writing/.
	markdown: {
		shikiConfig: { theme: siteCodeTheme, transformers: codeTransformers },
		// Astro's default Markdown processor, plus "#" links on h2–h4 (#242).
		processor: satteri({ hastPlugins: [headingAnchors] })
	},
	// Ship CSS inside the HTML instead of as render-blocking <link> requests: it's
	// small, and saves a round trip before first paint.
	build: { inlineStylesheets: 'always' },
	// Music player posters: fetched at build time, resized and served from this domain,
	// so YouTube isn't contacted until someone presses play.
	image: { domains: ['i.ytimg.com'] },
	// Fonts are preloaded and have metric-matched fallbacks (size-adjust etc.), so text
	// doesn't reflow when the webfont swaps in. Use via `var(--font-sans)` /
	// `var(--font-mono)`; the <Font> tags in BaseLayout emit the @font-face + preloads.
	fonts: [
		{
			name: 'Rubik Variable',
			cssVariable: '--font-sans',
			provider: fontsourceLocal('@fontsource-variable/rubik'),
			weights: ['300 900'],
			subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext', 'hebrew', 'arabic'],
			// Hand-tuned per-weight fallback faces live in global.scss: Astro's generated
			// one covers the whole variable weight range with regular Arial (no bold).
			fallbacks: ['Rubik Fallback', 'sans-serif'],
			optimizedFallbacks: false
		},
		{
			name: 'JetBrains Mono',
			cssVariable: '--font-mono',
			provider: fontsourceLocal('@fontsource/jetbrains-mono'),
			weights: ['400'],
			subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext', 'greek', 'vietnamese'],
			fallbacks: ['monospace']
		}
	],
	vite: {
		build: {
			// Emit Astro's processed <script>s as files instead of inlining the small ones.
			// The View Transitions router follows an incoming page's inline module script
			// with an empty `data:` script, which the CSP doesn't allow (#232).
			assetsInlineLimit: (file) => (file.endsWith('.js') ? false : undefined)
		},
		// Fixed icons in Svelte islands compile to inline-SVG components at build time
		// (`import IconX from '~icons/mdi/x'`) — no runtime fetch from the Iconify API.
		plugins: [
			Icons({
				compiler: 'svelte',
				scale: 1,
				defaultStyle: 'vertical-align:-0.125em',
				// Fail the build on a typo'd icon name instead of rendering nothing.
				autoInstall: false
			})
		]
	}
});
