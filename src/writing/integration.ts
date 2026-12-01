import type { AstroIntegration } from 'astro';

/**
 * The /writing section, behind a feature flag (#240). It's on under `astro dev`, or when
 * the build runs with `BLOG=true` (set in the Cloudflare Pages preview environment). In
 * production builds it's off: the routes aren't injected, so nothing under /writing is
 * built, and `__BLOG_ENABLED__` is false so links into the section are left out too.
 * CI checks that a default build contains neither.
 */
export function writing(): AstroIntegration {
	return {
		name: 'writing',
		hooks: {
			'astro:config:setup': ({ command, injectRoute, updateConfig }) => {
				const enabled = command === 'dev' || process.env.BLOG === 'true';
				updateConfig({ vite: { define: { __BLOG_ENABLED__: JSON.stringify(enabled) } } });
				if (!enabled) return;
				injectRoute({
					pattern: '/writing',
					entrypoint: './src/writing/pages/index.astro'
				});
				injectRoute({
					pattern: '/writing/rss.xml',
					entrypoint: './src/writing/pages/rss.xml.ts'
				});
				injectRoute({
					pattern: '/writing/tags',
					entrypoint: './src/writing/pages/tags/index.astro'
				});
				injectRoute({
					pattern: '/writing/tags/[tag]',
					entrypoint: './src/writing/pages/tags/[tag].astro'
				});
				injectRoute({
					pattern: '/writing/[slug]',
					entrypoint: './src/writing/pages/[slug].astro'
				});
			}
		}
	};
}
