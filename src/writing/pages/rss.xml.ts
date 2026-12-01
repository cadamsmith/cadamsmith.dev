import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPublishedPosts } from '../../lib/getPublishedPosts';
import { feedHtml } from '../../lib/feed';

// /writing/rss.xml (#244). Injected with the rest of /writing, so it's only built when
// the flag is on. Full post HTML, newest first; drafts are left out outside dev.
export async function GET(context: APIContext) {
	const site = context.site!;
	const feedUrl = new URL('/writing/rss.xml', site).href;
	const posts = await getPublishedPosts();
	return rss({
		title: 'Adam Smith: Writing',
		description:
			'Short posts by Adam Smith on software engineering, .NET and data tooling.',
		// The channel links to /writing; item links below are root-relative, so they still
		// resolve against the site's origin.
		site: new URL('/writing/', site).href,
		xmlns: { atom: 'http://www.w3.org/2005/Atom' },
		items: posts.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			pubDate: post.data.date,
			link: `/writing/${post.id}/`,
			categories: post.data.tags,
			content: feedHtml(post.rendered?.html ?? '', site)
		})),
		customData: `<language>en-us</language><atom:link href="${feedUrl}" rel="self" type="application/rss+xml"/>`,
		trailingSlash: true
	});
}
