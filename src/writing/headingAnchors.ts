import GithubSlugger from 'github-slugger';
import type { HastPluginEntry } from 'satteri';

/**
 * A Sätteri hast plugin (Astro's Markdown processor) that adds a "#" link to each
 * h2–h4 (#242), shown on hover or focus.
 *
 * Astro's own heading-id plugin runs after this one and keeps ids that are already
 * set, so this sets every heading's id the way Astro would: github-slugger over the
 * heading's text, in document order. The link has no text of its own (CSS draws the
 * "#"), so it doesn't end up in the heading text that `render()` returns.
 */
export const headingAnchors: HastPluginEntry = () => {
	const slugger = new GithubSlugger();
	return {
		name: 'cadamsmith:heading-anchors',
		element: {
			filter: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
			visit(node, ctx) {
				const text = ctx.textContent(node);
				const existing = node.properties?.id;
				const id = typeof existing === 'string' ? existing : slugger.slug(text);
				ctx.setProperty(node, 'id', id);
				if (!['h2', 'h3', 'h4'].includes(node.tagName)) return;
				ctx.appendChild(node, {
					type: 'element',
					tagName: 'a',
					properties: {
						className: ['heading-anchor'],
						href: `#${id}`,
						ariaLabel: `Link to this section: ${text}`
					},
					children: []
				});
			}
		}
	};
};
