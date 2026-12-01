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
