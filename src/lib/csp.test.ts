import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { buildPolicy, collectInlineHashes } from './csp';

const hash = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;

describe('collectInlineHashes', () => {
	it('hashes inline scripts and styles exactly as written', () => {
		const { scripts, styles } = collectInlineHashes(
			'<style>a{color:red}</style><script>  run()\n</script><script type="module">m()</script>'
		);
		expect([...styles]).toEqual([hash('a{color:red}')]);
		expect([...scripts]).toEqual([hash('  run()\n'), hash('m()')]);
	});

	it('skips external scripts, data blocks and empty elements', () => {
		const { scripts, styles } = collectInlineHashes(
			'<script src="/a.js"></script><script type="application/ld+json">{}</script><script></script><style></style>'
		);
		expect(scripts.size).toBe(0);
		expect(styles.size).toBe(0);
	});

	it('merges pages into one set, without duplicates', () => {
		const into = collectInlineHashes('<script>x()</script>');
		collectInlineHashes('<script>x()</script><script>y()</script>', into);
		expect(into.scripts.size).toBe(2);
	});
});

describe('buildPolicy', () => {
	it('allows the hashes, sorted, and locks down everything else', () => {
		const policy = buildPolicy({
			scripts: new Set(["'sha256-b'", "'sha256-a'"]),
			styles: new Set(["'sha256-c'"])
		});
		expect(policy).toContain(
			"script-src 'self' 'sha256-a' 'sha256-b' https://www.youtube.com https://static.cloudflareinsights.com;"
		);
		expect(policy).toContain("style-src 'self' 'sha256-c';");
		expect(policy).toContain("frame-ancestors 'none'");
		expect(policy).toContain("object-src 'none'");
		expect(policy).not.toContain("script-src 'self' 'unsafe-inline'");
	});
});
