/** The fields of a post entry these helpers need; `getCollection('posts')` entries fit. */
export interface PostLike {
	data: { date: Date; draft: boolean };
}

/**
 * Posts to show, newest first. Drafts are left out unless `includeDrafts` is set, which
 * the site does only in dev, even after /writing launches.
 */
export function publishedPosts<T extends PostLike>(
	posts: T[],
	includeDrafts: boolean
): T[] {
	return posts
		.filter((post) => includeDrafts || !post.data.draft)
		.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** Groups posts (already sorted newest first) by year, newest year first. */
export function groupByYear<T extends PostLike>(
	posts: T[]
): { year: number; posts: T[] }[] {
	const groups: { year: number; posts: T[] }[] = [];
	for (const post of posts) {
		const year = post.data.date.getUTCFullYear();
		const last = groups.at(-1);
		if (last?.year === year) last.posts.push(post);
		else groups.push({ year, posts: [post] });
	}
	return groups;
}

/**
 * "Dec 1, 2026". Front matter dates are parsed as UTC midnight, so format in UTC or a
 * visitor west of Greenwich would see the day before.
 */
export function formatPostDate(date: Date): string {
	return date.toLocaleDateString('en-US', {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		timeZone: 'UTC'
	});
}

/** `YYYY-MM-DD`, for `<time datetime>`. */
export function isoDate(date: Date): string {
	return date.toISOString().slice(0, 10);
}

/**
 * Words in a post's Markdown body, for "640 words" under the title. Code blocks,
 * inline code, URLs and Markdown syntax don't count; the prose does.
 */
export function wordCount(markdown: string): number {
	const prose = markdown
		.replace(/^(```|~~~)[\s\S]*?^\1/gm, ' ')
		.replace(/`[^`\n]*`/g, ' ')
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/https?:\/\/\S+/g, ' ')
		.replace(/[#>*_|~-]+/g, ' ');
	return prose.match(/[\p{L}\p{N}][\p{L}\p{N}'’.]*/gu)?.length ?? 0;
}

/** A heading as `render()` returns it. */
export interface PostHeading {
	depth: number;
	slug: string;
	text: string;
}

/** A post gets a table of contents once it has this many h2s. */
export const TOC_MIN_SECTIONS = 4;

/** The table of contents (h2s only), or none for a short post. */
export function tableOfContents(headings: PostHeading[]): PostHeading[] | undefined {
	const sections = headings.filter((heading) => heading.depth === 2);
	return sections.length >= TOC_MIN_SECTIONS ? sections : undefined;
}

/**
 * The posts either side of `id` in a newest-first list: `older` is the one published
 * before it, `newer` the one after.
 */
export function adjacentPosts<T extends { id: string }>(
	posts: T[],
	id: string
): { newer?: T; older?: T } {
	const index = posts.findIndex((post) => post.id === id);
	if (index === -1) return {};
	return { newer: posts[index - 1], older: posts[index + 1] };
}

/** A tag as a lowercase URL slug: "ASP.NET Core" → "asp-net-core". */
export function tagSlug(tag: string): string {
	return tag
		.trim()
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, '-')
		.replace(/^-+|-+$/g, '');
}

/** A post's tags as unique slugs, in the order written. */
export function postTags(tags: string[]): string[] {
	return [...new Set(tags.map(tagSlug).filter(Boolean))];
}

/**
 * Every tag with its posts (kept in the order given, so newest first), most-used tag
 * first and ties alphabetical.
 */
export function postsByTag<T extends { data: { tags: string[] } }>(
	posts: T[]
): { tag: string; posts: T[] }[] {
	const byTag = new Map<string, T[]>();
	for (const post of posts) {
		for (const tag of postTags(post.data.tags)) {
			byTag.set(tag, [...(byTag.get(tag) ?? []), post]);
		}
	}
	return [...byTag]
		.map(([tag, tagged]) => ({ tag, posts: tagged }))
		.sort((a, b) => b.posts.length - a.posts.length || a.tag.localeCompare(b.tag));
}
