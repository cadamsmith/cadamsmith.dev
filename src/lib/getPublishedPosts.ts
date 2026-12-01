import { getCollection } from 'astro:content';
import { publishedPosts } from './posts';

/** Published posts, newest first. Drafts are included only in dev. */
export async function getPublishedPosts() {
	return publishedPosts(await getCollection('posts'), import.meta.env.DEV);
}
