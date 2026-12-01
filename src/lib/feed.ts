/**
 * A post's rendered HTML, made fit for a feed reader: the code blocks' copy buttons
 * (they need the site's script) and the headings' "#" links are dropped, and root-relative links and images are
 * made absolute, since readers resolve them against the feed, not the post.
 */
export function feedHtml(html: string, site: URL | string): string {
	const origin = new URL(site).origin;
	return (
		html
			.replace(/<button[^>]*\bdata-copy\b[^>]*>[\s\S]*?<\/button>/g, '')
			// The headings' "#" links are empty (the site's CSS draws the "#").
			.replace(/<a [^>]*\bclass="heading-anchor"[^>]*><\/a>/g, '')
			.replace(/\b(href|src)="\/(?!\/)/g, `$1="${origin}/`)
	);
}
