/**
 * Things the terminal and the command palette can do to the page. Islands talk to
 * each other through window CustomEvents (like `morocco:reveal`), never imports.
 */

export type MusicCommand = 'toggle' | 'play' | 'pause' | 'next' | 'previous';

export const MUSIC_EVENT = 'music:control';
export const TERMINAL_FOCUS_EVENT = 'terminal:focus';

function prefersReducedMotion(): boolean {
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

async function navigateTo(href: string) {
	// Imported lazily so this module stays importable from unit tests.
	const { navigate } = await import('astro:transitions/client');
	await navigate(href);
}

/** Scroll to a home-page section and briefly light up its heading. */
export function goToSection(id: string) {
	const section = document.getElementById(id);
	if (!section || location.pathname !== '/') {
		void navigateTo(`/#${id}`);
		return;
	}

	const target = id === 'about' ? document.body : section;
	target.scrollIntoView({
		behavior: prefersReducedMotion() ? 'auto' : 'smooth',
		block: 'start'
	});
	history.replaceState(history.state, '', id === 'about' ? '/' : `#${id}`);

	const heading = section.querySelector('h1, h2');
	if (heading) {
		heading.classList.remove('section-flash');
		// Force a reflow so repeat jumps restart the animation.
		void (heading as HTMLElement).offsetWidth;
		heading.classList.add('section-flash');
		heading.addEventListener(
			'animationend',
			() => heading.classList.remove('section-flash'),
			{
				once: true
			}
		);
	}
}

export function goToPage(href: string) {
	void navigateTo(href);
}

/** `/songs`, pointing at the track that's on the player if there is one (for the morph). */
export function songsHref(): string {
	return (
		document.querySelector<HTMLAnchorElement>('a[data-songs-link]')?.href ?? '/songs'
	);
}

export function openExternal(url: string) {
	if (url.startsWith('mailto:')) {
		location.href = url;
		return;
	}
	window.open(url, '_blank', 'noopener,noreferrer');
}

export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}

export interface NowPlaying {
	title: string;
	artist: string;
	playing: boolean;
}

/** State of the music player on this page, or null if there isn't one (yet). */
export function nowPlaying(): NowPlaying | null {
	const player = document.querySelector<HTMLElement>('[data-music-player][data-ready]');
	if (!player) return null;
	return {
		title: player.dataset.title ?? '',
		artist: player.dataset.artist ?? '',
		playing: player.dataset.playing === 'true'
	};
}

/** Returns false when there's no hydrated player to receive the command. */
export function controlMusic(command: MusicCommand): boolean {
	if (!nowPlaying()) return false;
	window.dispatchEvent(new CustomEvent(MUSIC_EVENT, { detail: command }));
	return true;
}

/** Whether the hero terminal is on screen at this viewport size. */
export function terminalAvailable(): boolean {
	const terminal = document.querySelector<HTMLElement>('.terminal');
	return !!terminal && terminal.offsetParent !== null;
}

export function focusTerminal() {
	document.body.scrollIntoView({
		behavior: prefersReducedMotion() ? 'auto' : 'smooth',
		block: 'start'
	});
	window.dispatchEvent(new CustomEvent(TERMINAL_FOCUS_EVENT));
}
