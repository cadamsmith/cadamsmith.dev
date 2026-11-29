/**
 * Build-time icon rendering. Resolves `prefix:name` Iconify icons from the locally
 * installed `@iconify-json/*` sets into inline SVG strings, so icons ship in the HTML
 * instead of being fetched from api.iconify.design at runtime (which made them pop in
 * as you scrolled).
 *
 * Server-only: import this from Astro frontmatter, never from a client island (it
 * pulls in whole icon sets). Svelte islands with fixed icons use `~icons/<set>/<name>`
 * components (unplugin-icons) instead; data-driven icons are resolved here and passed
 * down as SVG strings.
 */
import { getIconData, iconToHTML, iconToSVG, replaceIDs } from '@iconify/utils';
import type { IconifyJSON } from '@iconify/types';
import { icons as devicon } from '@iconify-json/devicon';
import { icons as gcp } from '@iconify-json/gcp';
import { icons as mdi } from '@iconify-json/mdi';
import { icons as simpleIcons } from '@iconify-json/simple-icons';
import { icons as skillIcons } from '@iconify-json/skill-icons';

const sets: Record<string, IconifyJSON> = {
	devicon,
	gcp,
	mdi,
	'simple-icons': simpleIcons,
	'skill-icons': skillIcons
};

/** Returns an inline `<svg>` for an Iconify name like `mdi:email`. Throws if unknown. */
export function iconSvg(name: string, attrs: Record<string, string> = {}): string {
	const [prefix, icon] = name.split(':');
	const set = sets[prefix];
	const data = set && getIconData(set, icon);
	if (!data) {
		throw new Error(
			`Unknown icon "${name}". Install @iconify-json/${prefix} and register it in src/lib/icons.ts.`
		);
	}
	const { attributes, body } = iconToSVG(data, { height: '1em' });
	return iconToHTML(replaceIDs(body), {
		...attributes,
		'aria-hidden': 'true',
		style: 'vertical-align:-0.125em',
		...attrs
	});
}
