/**
 * Checks that every song's YouTube video still exists and can be embedded (#234). The
 * embed page returns 200 even for a removed video, so this asks YouTube's oEmbed
 * endpoint instead: 404 means removed, 401/403 means private or not embeddable.
 *
 * Usage:  node tools/links/youtube.ts [--out <file>]
 *   --out <file>   write a Markdown list of unavailable videos here
 * Exits 1 if any video is unavailable. Other failures (rate limits, 5xx) are printed as
 * warnings and don't fail the run.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { extractVideoId } from '../../src/lib/youtube.ts';

const SONGS = 'src/content/songs';
const outIndex = process.argv.indexOf('--out');
const out = outIndex === -1 ? undefined : process.argv[outIndex + 1];

const songs = readdirSync(SONGS)
	.filter((f) => f.endsWith('.yaml'))
	.map((file) => {
		const text = readFileSync(join(SONGS, file), 'utf8');
		const field = (name: string) =>
			new RegExp(`^${name}:\\s*['"]?(.*?)['"]?\\s*$`, 'm').exec(text)?.[1] ?? '';
		return {
			file: join(SONGS, file),
			title: `${field('title')} (${field('artist')})`,
			id: extractVideoId(field('youtubeEmbedUrl'))
		};
	});

const broken: string[] = [];
for (const song of songs) {
	const watch = `https://www.youtube.com/watch?v=${song.id}`;
	const res = await fetch(
		`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watch)}`
	);
	if (res.ok) continue;
	if ([400, 401, 403, 404].includes(res.status)) {
		const why = res.status === 404 || res.status === 400 ? 'removed' : 'private or not embeddable';
		broken.push(`- [ ] ${song.title}: ${watch} is ${why} (HTTP ${res.status}), in \`${song.file}\``);
	} else {
		console.warn(`warning: couldn't check ${watch}: HTTP ${res.status}`);
	}
}

console.log(`${songs.length} videos checked, ${broken.length} unavailable`);
if (broken.length) console.log(broken.join('\n'));
if (out) writeFileSync(out, broken.join('\n') + (broken.length ? '\n' : ''));
process.exit(broken.length ? 1 : 0);
