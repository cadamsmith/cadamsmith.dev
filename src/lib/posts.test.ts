import { describe, it, expect } from 'vitest';
import { formatPostDate, groupByYear, isoDate, publishedPosts } from './posts';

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
