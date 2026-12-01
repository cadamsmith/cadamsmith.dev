/**
 * A post's rendered HTML, made fit for a feed reader: the code blocks' copy buttons
 * (they need the site's script) are dropped, and root-relative links and images are
 * made absolute, since readers resolve them against the feed, not the post.
 */
export function feedHtml(html: string, site: URL | string): string {
	const origin = new URL(site).origin;
	return html
		.replace(/<button[^>]*\bdata-copy\b[^>]*>[\s\S]*?<\/button>/g, '')
		.replace(/\b(href|src)="\/(?!\/)/g, `$1="${origin}/`);
}
