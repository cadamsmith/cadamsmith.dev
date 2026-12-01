import { describe, it, expect } from 'vitest';
import { codeToHtml } from 'shiki';
import { codeTransformers, titleFromMeta } from './shikiTransformers';
import { siteCodeTheme } from './shikiTheme';

describe('titleFromMeta', () => {
	it('reads title="…"', () => {
		expect(titleFromMeta('title="src/lib/foo.ts"')).toBe('src/lib/foo.ts');
	});

	it('reads it alongside a line range', () => {
		expect(titleFromMeta('{2,4} title="Program.cs"')).toBe('Program.cs');
	});

	it('returns undefined without one', () => {
		expect(titleFromMeta('{2,4}')).toBeUndefined();
		expect(titleFromMeta(undefined)).toBeUndefined();
	});
});

const render = (code: string, meta?: string) =>
	codeToHtml(code, {
		lang: 'ts',
		theme: siteCodeTheme,
		transformers: codeTransformers,
		meta: meta ? { __raw: meta } : undefined
	});

describe('code block frame', () => {
	it('wraps the block in a figure with a copy button', async () => {
		const html = await render('const a = 1;');
		expect(html).toMatch(/^<figure class="code-block"><button[^>]*class="code-copy"/);
		expect(html).toContain('data-copy');
		expect(html).not.toContain('figcaption');
	});

	it('adds a filename caption from the meta string', async () => {
		const html = await render('const a = 1;', 'title="src/a.ts"');
		expect(html).toContain('<figcaption class="code-title">src/a.ts</figcaption>');
	});

	it('marks highlighted and diff lines, and removes the notation comments', async () => {
		const html = await render(
			[
				'const a = 1; // [!code highlight]',
				'const b = 1; // [!code --]',
				'const b = 2; // [!code ++]'
			].join('\n')
		);
		expect(html).toContain('line highlighted');
		expect(html).toContain('line diff remove');
		expect(html).toContain('line diff add');
		expect(html).not.toContain('[!code');
	});

	it('highlights lines from a {n,m} range', async () => {
		const html = await render('a;\nb;\nc;', '{2}');
		expect(html.match(/class="line highlighted"/g)).toHaveLength(1);
	});
});
