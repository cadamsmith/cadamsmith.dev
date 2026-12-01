import { describe, expect, it } from 'vitest';
import {
	siteSections,
	toCommandPost,
	fuzzyMatch,
	slug,
	splitCommand,
	suggestCompletion
} from './commands';

describe('splitCommand', () => {
	it('lowercases the command and keeps argument casing', () => {
		expect(splitCommand('  CAT  Quelvo ')).toEqual({ name: 'cat', args: ['Quelvo'] });
	});

	it('handles empty input', () => {
		expect(splitCommand('   ')).toEqual({ name: '', args: [] });
	});
});

describe('slug', () => {
	it('hyphenates and lowercases', () => {
		expect(slug(' Catan Board  Generator ')).toBe('catan-board-generator');
	});
});

describe('fuzzyMatch', () => {
	it('matches subsequences and reports indices', () => {
		expect(fuzzyMatch('xp', 'Experience')?.indices).toEqual([1, 2]);
	});

	it('returns null when a character is missing', () => {
		expect(fuzzyMatch('xyz', 'Experience')).toBeNull();
	});

	it('ranks word-start and consecutive matches higher', () => {
		const strong = fuzzyMatch('exp', 'Experience')!;
		const weak = fuzzyMatch('exp', 'Index of pages')!;
		expect(strong.score).toBeGreaterThan(weak.score);
	});

	it('matches everything for an empty query', () => {
		expect(fuzzyMatch('', 'anything')).toEqual({ score: 0, indices: [] });
	});
});

describe('suggestCompletion', () => {
	const commands = ['cat', 'clear', 'goto', 'help'];
	const argsFor = (c: string) => (c === 'goto' ? ['experience', 'projects'] : []);

	it('completes a command name', () => {
		expect(suggestCompletion('go', [], commands, argsFor)).toBe('goto');
	});

	it('completes an argument after a space', () => {
		expect(suggestCompletion('goto ex', [], commands, argsFor)).toBe('goto experience');
	});

	it('prefers the most recent history entry', () => {
		expect(suggestCompletion('c', ['clear', 'cat quelvo'], commands, argsFor)).toBe(
			'cat quelvo'
		);
	});

	it('keeps what was typed and only appends', () => {
		expect(suggestCompletion('GO', [], commands, argsFor)).toBe('GOto');
	});

	it('returns nothing when the input is already complete or unknown', () => {
		expect(suggestCompletion('goto', [], commands, argsFor)).toBe('');
		expect(suggestCompletion('zzz', [], commands, argsFor)).toBe('');
		expect(suggestCompletion('', ['help'], commands, argsFor)).toBe('');
	});
});

describe('siteSections', () => {
	it('adds Writing before Contact only when asked', () => {
		expect(siteSections(false).map((x) => x.id)).toEqual([
			'about',
			'technologies',
			'experience',
			'projects',
			'contact'
		]);
		expect(siteSections(true).map((x) => x.id)).toEqual([
			'about',
			'technologies',
			'experience',
			'projects',
			'writing',
			'contact'
		]);
	});
});

describe('toCommandPost', () => {
	it('keeps the slug, title, tagline and an ISO date', () => {
		expect(
			toCommandPost({
				id: 'a-post',
				data: { title: 'A post', description: 'About it.', date: new Date('2026-12-01') }
			})
		).toEqual({
			slug: 'a-post',
			title: 'A post',
			description: 'About it.',
			date: '2026-12-01'
		});
	});
});
