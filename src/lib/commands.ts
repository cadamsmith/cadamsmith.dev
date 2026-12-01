/**
 * Shared vocabulary for the two command surfaces: the hero terminal and the
 * ⌘K palette. Pure functions only (DOM side effects live in siteActions.ts),
 * so they're unit-tested.
 */

import { blogEnabled } from '../writing/flag';

export interface SiteSection {
	id: string;
	label: string;
}

/**
 * Sections of the home page, in page order. Ids match the `<section id>`s in
 * index.astro. Writing is there only while /writing is built (#246).
 */
export function siteSections(includeWriting: boolean): SiteSection[] {
	return [
		{ id: 'about', label: 'About' },
		{ id: 'technologies', label: 'Technologies' },
		{ id: 'experience', label: 'Experience' },
		{ id: 'projects', label: 'Projects' },
		...(includeWriting ? [{ id: 'writing', label: 'Writing' }] : []),
		{ id: 'contact', label: 'Contact' }
	];
}

export const SECTIONS: SiteSection[] = siteSections(blogEnabled);

/** The slice of a project both command surfaces need. */
export interface CommandProject {
	name: string;
	emoji: string;
	description: string;
	technologies: string[];
	status?: string;
	/** Live site if there is one, otherwise the repository. */
	url?: string;
}

export function toCommandProject(project: {
	name: string;
	emoji: string;
	description: string;
	technologies: string[];
	status?: string;
	liveUrl?: string;
	githubUrl?: string;
}): CommandProject {
	return {
		name: project.name,
		emoji: project.emoji,
		description: project.description,
		technologies: project.technologies,
		status: project.status,
		url: project.liveUrl ?? project.githubUrl
	};
}

/** The slice of a post both command surfaces need (#246). */
export interface CommandPost {
	slug: string;
	title: string;
	description: string;
	/** `YYYY-MM-DD`. */
	date: string;
}

export function toCommandPost(post: {
	id: string;
	data: { title: string; description: string; date: Date };
}): CommandPost {
	return {
		slug: post.id,
		title: post.data.title,
		description: post.data.description,
		date: post.data.date.toISOString().slice(0, 10)
	};
}

/** Lowercase, hyphenated form used as a terminal argument (`cat catan-board-generator`). */
export function slug(text: string): string {
	return text.trim().toLowerCase().replace(/\s+/g, '-');
}

/** Split a command line into a lowercased command name and its arguments. */
export function splitCommand(input: string): { name: string; args: string[] } {
	const [name = '', ...args] = input.trim().split(/\s+/).filter(Boolean);
	return { name: name.toLowerCase(), args };
}

export interface FuzzyMatch {
	score: number;
	/** Indices in `text` of the matched characters, for highlighting. */
	indices: number[];
}

/**
 * Subsequence match: every character of `query` must appear in `text`, in order.
 * Scores reward consecutive runs and matches at the start of words, so `exp`
 * ranks "Experience" above "Copy email address". Returns null on no match.
 */
export function fuzzyMatch(query: string, text: string): FuzzyMatch | null {
	const q = query.toLowerCase().replace(/\s+/g, '');
	if (!q) return { score: 0, indices: [] };

	const t = text.toLowerCase();
	const indices: number[] = [];
	let score = 0;
	let from = 0;

	for (const char of q) {
		const at = t.indexOf(char, from);
		if (at === -1) return null;

		const previous = indices[indices.length - 1];
		if (previous !== undefined && at === previous + 1) score += 5;
		if (at === 0 || /[\s\-_./]/.test(t[at - 1])) score += 8;
		// Small penalty for skipping characters keeps tight matches on top.
		score -= Math.min(at - from, 4);

		indices.push(at);
		from = at + 1;
	}

	// Prefer shorter labels when everything else is equal.
	score -= t.length * 0.05;
	return { score, indices };
}

/**
 * Fish-style autosuggestion for the terminal: the full line the visitor is most
 * likely typing, or '' when there's nothing to add.
 *
 * The most recent matching history entry wins; otherwise the first command (or,
 * after a space, the first argument for that command) that extends the input.
 */
export function suggestCompletion(
	input: string,
	history: readonly string[],
	commands: readonly string[],
	argsFor: (command: string) => readonly string[]
): string {
	if (!input.trim()) return '';
	const lower = input.toLowerCase();

	for (let i = history.length - 1; i >= 0; i--) {
		const entry = history[i];
		if (entry.length > input.length && entry.toLowerCase().startsWith(lower)) {
			return input + entry.slice(input.length);
		}
	}

	const space = input.search(/\s/);
	if (space === -1) {
		const match = commands.find((c) => c.length > input.length && c.startsWith(lower));
		return match ? input + match.slice(input.length) : '';
	}

	const command = input.slice(0, space).toLowerCase();
	const rest = input.slice(space).replace(/^\s+/, '');
	// Only complete the first argument.
	if (/\s/.test(rest)) return '';
	const partial = rest.toLowerCase();
	const match = argsFor(command).find(
		(arg) => arg.length > partial.length && arg.toLowerCase().startsWith(partial)
	);
	return match ? input + match.slice(partial.length) : '';
}

export function escapeHtml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}
