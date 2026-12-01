import { describe, it, expect } from 'vitest';
import { feedHtml } from './feed';

const site = 'https://cadamsmith.dev';

describe('feedHtml', () => {
	it('drops the code blocks’ copy buttons', () => {
		const html =
			'<figure class="code-block"><button type="button" class="code-copy" data-copy="">Copy</button><pre>x</pre></figure>';
		expect(feedHtml(html, site)).toBe('<figure class="code-block"><pre>x</pre></figure>');
	});

	it('makes root-relative links and images absolute', () => {
		expect(feedHtml('<a href="/writing/x/">x</a><img src="/images/a.png">', site)).toBe(
			'<a href="https://cadamsmith.dev/writing/x/">x</a><img src="https://cadamsmith.dev/images/a.png">'
		);
	});

	it('leaves absolute, protocol-relative and fragment links alone', () => {
		const html =
			'<a href="https://github.com/x">a</a><a href="//cdn.example/y">b</a><a href="#top">c</a>';
		expect(feedHtml(html, site)).toBe(html);
	});
});
