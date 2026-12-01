import { describe, it, expect } from 'vitest';
import {
	adjacentPosts,
	formatPostDate,
	groupByYear,
	isoDate,
	postsByTag,
	postTags,
	publishedPosts,
	tableOfContents,
	tagSlug,
	wordCount
} from './posts';

const post = (id: string, date: string, draft = false) => ({
	id,
	data: { date: new Date(date), draft }
});

describe('publishedPosts', () => {
	const posts = [
		post('old', '2025-03-01'),
		post('draft', '2026-06-01', true),
		post('new', '2026-12-01')
	];

	it('leaves out drafts and sorts newest first', () => {
		expect(publishedPosts(posts, false).map((p) => p.id)).toEqual(['new', 'old']);
	});

	it('includes drafts when asked (dev)', () => {
		expect(publishedPosts(posts, true).map((p) => p.id)).toEqual(['new', 'draft', 'old']);
	});

	it("doesn't mutate the input", () => {
		publishedPosts(posts, true);
		expect(posts.map((p) => p.id)).toEqual(['old', 'draft', 'new']);
	});
});

describe('groupByYear', () => {
	it('groups sorted posts by year, newest year first', () => {
		const groups = groupByYear([
			post('b', '2026-12-01'),
			post('a', '2026-01-15'),
			post('c', '2024-07-04')
		]);
		expect(groups.map((g) => [g.year, g.posts.map((p) => p.id)])).toEqual([
			[2026, ['b', 'a']],
			[2024, ['c']]
		]);
	});

	it('returns no groups for no posts', () => {
		expect(groupByYear([])).toEqual([]);
	});
});

describe('formatPostDate', () => {
	it('formats in UTC, so a front matter date never shows as the day before', () => {
		expect(formatPostDate(new Date('2026-12-01'))).toBe('Dec 1, 2026');
	});
});

describe('isoDate', () => {
	it('gives YYYY-MM-DD', () => {
		expect(isoDate(new Date('2026-12-01'))).toBe('2026-12-01');
	});
});

describe('wordCount', () => {
	it('counts prose words', () => {
		expect(wordCount('One two three.\n\nFour five.')).toBe(5);
	});

	it('leaves out code blocks, inline code, link URLs and Markdown syntax', () => {
		const md = [
			'## A heading here',
			'',
			'Some `inline code` and a [link text](https://example.com/a/b).',
			'',
			'```ts',
			'const notCounted = [1, 2, 3];',
			'```',
			'',
			'- a list item'
		].join('\n');
		// A heading here (3) + Some and a link text (5) + a list item (3)
		expect(wordCount(md)).toBe(11);
	});

	it('counts contractions and dotted names as one word', () => {
		expect(wordCount("It doesn't run on ASP.NET today")).toBe(6);
	});
});

describe('tableOfContents', () => {
	const h = (depth: number, n: number) => ({ depth, slug: `s${n}`, text: `S${n}` });

	it('is left out below four sections', () => {
		expect(tableOfContents([h(2, 1), h(2, 2), h(3, 3), h(2, 4)])).toBeUndefined();
	});

	it('lists the h2s from four sections up', () => {
		const toc = tableOfContents([h(2, 1), h(3, 2), h(2, 3), h(2, 4), h(2, 5)]);
		expect(toc?.map((x) => x.slug)).toEqual(['s1', 's3', 's4', 's5']);
	});
});

describe('adjacentPosts', () => {
	const posts = [{ id: 'newest' }, { id: 'middle' }, { id: 'oldest' }];

	it('finds the newer and older neighbours in a newest-first list', () => {
		expect(adjacentPosts(posts, 'middle')).toEqual({
			newer: { id: 'newest' },
			older: { id: 'oldest' }
		});
	});

	it('has no newer post at the top and no older one at the bottom', () => {
		expect(adjacentPosts(posts, 'newest').newer).toBeUndefined();
		expect(adjacentPosts(posts, 'oldest').older).toBeUndefined();
	});

	it('returns nothing for an unknown id', () => {
		expect(adjacentPosts(posts, 'missing')).toEqual({});
	});
});

describe('tagSlug', () => {
	it('lowercases and joins words with hyphens', () => {
		expect(tagSlug('ASP.NET Core')).toBe('asp-net-core');
		expect(tagSlug('  DotNet ')).toBe('dotnet');
		expect(tagSlug('C#')).toBe('c');
	});
});

describe('postTags', () => {
	it('normalises and de-duplicates, keeping the written order', () => {
		expect(postTags(['DotNet', 'migration', 'dotnet', ' '])).toEqual([
			'dotnet',
			'migration'
		]);
	});
});

describe('postsByTag', () => {
	const p = (id: string, tags: string[]) => ({ id, data: { tags } });

	it('groups posts by tag, most-used first, ties alphabetical', () => {
		const groups = postsByTag([
			p('new', ['dotnet', 'Migration']),
			p('mid', ['dotnet', 'aspnet']),
			p('old', ['migration'])
		]);
		expect(groups.map((g) => [g.tag, g.posts.map((x) => x.id)])).toEqual([
			['dotnet', ['new', 'mid']],
			['migration', ['new', 'old']],
			['aspnet', ['mid']]
		]);
	});
});
