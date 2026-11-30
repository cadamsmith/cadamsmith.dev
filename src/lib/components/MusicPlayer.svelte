<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import type { YTPlayer, YTPlayerOptions } from '../types/youtube';
	import IconPause from '~icons/mdi/pause';
	import IconPlay from '~icons/mdi/play';
	import IconMusicNote from '~icons/mdi/music-note';
	import IconPlaylistMusic from '~icons/mdi/playlist-music';
	import IconSkipNext from '~icons/mdi/skip-next';
	import IconSkipPrevious from '~icons/mdi/skip-previous';
	import IconArrowRight from '~icons/mdi/arrow-right';
	import { MUSIC_EVENT, type MusicCommand } from '../siteActions';

	interface Track {
		title: string;
		artist: string;
		videoId: string;
		/** Build-time, self-hosted 16:9 thumbnail. */
		poster: string;
	}

	const { tracks: input }: { tracks: Track[] } = $props();

	// The server renders the first track so the set is in the HTML. An inline script
	// after the island (index.astro) shuffles, rewrites that markup to its pick before
	// first paint and leaves the pick in window.__musicStart, so hydration starts from
	// what's already on screen instead of swapping tracks in view.
	function startingTracks(): { tracks: Track[]; index: number } {
		const start = typeof window === 'undefined' ? undefined : window.__musicStart;
		const byId = new Map(input.map((track) => [track.videoId, track]));
		const shuffled = start?.order
			.map((id) => byId.get(id))
			.filter((t) => t !== undefined);
		if (!start || shuffled?.length !== input.length)
			return { tracks: [...input], index: 0 };
		return { tracks: shuffled, index: start.index };
	}
	const start = startingTracks();

	let tracks = $state<Track[]>(start.tracks);
	let index = $state(start.index);
	let isPlaying = $state(false);
	let isReady = $state(false);
	// The YouTube API (~1.1MB of third-party JS) loads on the first play click,
	// not on scroll, so nobody pays for it unless they actually want music.
	let isLoading = $state(false);
	let playOnReady = false;
	let showPlaylist = $state(false);
	// Brief static burst when the visitor changes channel.
	let isTuning = $state(false);
	// Tells the terminal and command palette that commands will be heard.
	let isMounted = $state(false);
	let tuneTimer: ReturnType<typeof setTimeout> | undefined;

	let host: HTMLDivElement;
	let root: HTMLDivElement;
	let player: YTPlayer | null = null;

	const current = $derived(tracks[index]);
	const channel = $derived(String(index + 1).padStart(2, '0'));

	// Light-dismiss the playlist popover on outside click or Escape.
	$effect(() => {
		if (!showPlaylist) return;

		// Open on the current channel rather than the top of the list.
		root?.querySelector('.track.active')?.scrollIntoView({ block: 'nearest' });

		function onPointerDown(event: PointerEvent) {
			if (root && !root.contains(event.target as Node)) showPlaylist = false;
		}
		function onKeydown(event: KeyboardEvent) {
			if (event.key === 'Escape') showPlaylist = false;
		}

		document.addEventListener('pointerdown', onPointerDown);
		document.addEventListener('keydown', onKeydown);
		return () => {
			document.removeEventListener('pointerdown', onPointerDown);
			document.removeEventListener('keydown', onKeydown);
		};
	});

	onMount(() => {
		if (tracks.length === 0) return;
		isMounted = true;

		// Commands from the terminal and the command palette.
		function onControl(event: Event) {
			const command = (event as CustomEvent<MusicCommand>).detail;
			if (command === 'next') nextSong();
			else if (command === 'previous') previousSong();
			else if (command === 'toggle') togglePlay();
			else if ((command === 'play') !== isPlaying) togglePlay();
		}

		// Morph into this track's card on /songs: name the matching card in the
		// incoming page before the view transition snapshots it.
		function onBeforeSwap(event: Event) {
			const { to, newDocument } = event as Event & { to: URL; newDocument: Document };
			if (to.pathname !== '/songs') return;
			const card = newDocument.getElementById(`song-${current.videoId}`);
			const frame = card?.querySelector<HTMLElement>('.song-frame');
			if (!card || !frame) return;
			frame.style.viewTransitionName = 'now-playing';
			card
				.querySelector<HTMLElement>('.song-title')
				?.style.setProperty('view-transition-name', 'now-playing-title');
		}

		window.addEventListener(MUSIC_EVENT, onControl);
		document.addEventListener('astro:before-swap', onBeforeSwap);
		return () => {
			window.removeEventListener(MUSIC_EVENT, onControl);
			document.removeEventListener('astro:before-swap', onBeforeSwap);
		};
	});

	onDestroy(() => {
		clearTimeout(tuneTimer);
		player?.destroy();
		player = null;
	});

	function loadApi() {
		if (isLoading) return;
		isLoading = true;
		if (window.YT?.Player) {
			createPlayer();
			return;
		}

		// Chain onto any existing ready hook so multiple consumers don't clobber it.
		const previous = window.onYouTubeIframeAPIReady;
		window.onYouTubeIframeAPIReady = () => {
			previous?.();
			createPlayer();
		};

		const apiSrc = 'https://www.youtube.com/iframe_api';
		if (!document.querySelector(`script[src="${apiSrc}"]`)) {
			const tag = document.createElement('script');
			tag.src = apiSrc;
			document.head.appendChild(tag);
		}
	}

	function createPlayer() {
		if (!window.YT?.Player || !host) return;

		const options: YTPlayerOptions = {
			// Privacy-enhanced mode: no third-party cookies until playback.
			host: 'https://www.youtube-nocookie.com',
			videoId: tracks[index].videoId,
			width: '100%',
			height: '100%',
			playerVars: {
				autoplay: 1,
				controls: 0,
				rel: 0,
				modestbranding: 1,
				playsinline: 1
			},
			events: {
				onReady: () => {
					isReady = true;
					// The visitor may have skipped tracks while the API loaded.
					if (playOnReady) player?.loadVideoById(tracks[index].videoId);
				},
				onStateChange: (event) => {
					const state = window.YT?.PlayerState;
					if (!state) return;

					if (event.data === state.PLAYING) {
						isPlaying = true;
					} else if (event.data === state.ENDED) {
						isPlaying = false;
						nextSong(); // auto-advance to the next track
					} else {
						isPlaying = false;
					}
				}
			}
		};

		player = new window.YT.Player(host, options);
	}

	function onScreenClick() {
		// A click on the screen dismisses the playlist first, otherwise toggles playback.
		if (showPlaylist) {
			showPlaylist = false;
			return;
		}
		togglePlay();
	}

	function togglePlay() {
		// Player methods don't exist until onReady, so a click mid-load just
		// (re)queues playback instead of calling into a half-built player.
		if (!player || !isReady) {
			playOnReady = true;
			loadApi();
			return;
		}
		if (isPlaying) player.pauseVideo();
		else player.playVideo();
	}

	function tune() {
		clearTimeout(tuneTimer);
		isTuning = false;
		// Restart the animation even on rapid repeat clicks.
		requestAnimationFrame(() => {
			isTuning = true;
			tuneTimer = setTimeout(() => (isTuning = false), 320);
		});
	}

	function playIndex(next: number) {
		index = next;
		tune();
		if (isReady) player?.loadVideoById(tracks[index].videoId);
	}

	function nextSong() {
		playIndex((index + 1) % tracks.length);
	}

	function previousSong() {
		playIndex((index - 1 + tracks.length) % tracks.length);
	}

	function selectTrack(i: number) {
		playIndex(i);
		showPlaylist = false;
	}
</script>

{#if current}
	<div
		class="player"
		class:playing={isPlaying}
		bind:this={root}
		data-music-player
		data-ready={isMounted || undefined}
		data-playing={isPlaying}
		data-title={current.title}
		data-artist={current.artist}
	>
		<div class="set" style:view-transition-name="now-playing">
			<div class="screen" class:started={isLoading}>
				<img
					class="poster"
					src={current.poster}
					alt=""
					width="480"
					height="270"
					loading="lazy"
					decoding="async"
				/>
				<!-- Replaced in place by the YouTube iframe on the first play click. -->
				<div class="host"><div bind:this={host}></div></div>
				<span class="static" class:on={isTuning} aria-hidden="true"></span>
				<!-- Transparent layer intercepts clicks (blocking YouTube's own controls)
				     and drives our play/pause instead. -->
				<button
					class="screen-button"
					aria-label={isPlaying ? 'Pause' : `Play ${current.title}`}
					onclick={onScreenClick}
				>
					{#if !isLoading}
						<span class="play-badge" aria-hidden="true"><IconPlay /></span>
					{/if}
				</button>
			</div>

			<div class="panel">
				<span class="channel" aria-label="Track {index + 1} of {tracks.length}">
					CH {channel}
				</span>

				<div class="transport">
					<button
						onclick={() => (showPlaylist = !showPlaylist)}
						aria-label="Track list"
						aria-expanded={showPlaylist}
						class:active={showPlaylist}
					>
						<IconPlaylistMusic />
					</button>
					<button onclick={previousSong} aria-label="Previous Song">
						<IconSkipPrevious />
					</button>
					<button onclick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'}>
						{#if isPlaying}
							<IconPause />
						{:else}
							<IconPlay />
						{/if}
					</button>
					<button onclick={nextSong} aria-label="Next Song">
						<IconSkipNext />
					</button>
				</div>

				{#if showPlaylist}
					<ul class="playlist" role="listbox" aria-label="Tracks">
						{#each tracks as track, i (track.videoId)}
							<li>
								<button
									class="track"
									class:active={i === index}
									role="option"
									aria-selected={i === index}
									onclick={() => selectTrack(i)}
								>
									<span class="track-channel">{String(i + 1).padStart(2, '0')}</span>
									<span class="track-text">
										<span class="track-title">{track.title}</span>
										<span class="track-artist">{track.artist}</span>
									</span>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>

		<p class="caption" aria-live="polite">
			{#if isPlaying}
				<span class="equalizer" aria-hidden="true">
					<span></span>
					<span></span>
					<span></span>
					<span></span>
				</span>
			{:else}
				<IconMusicNote class="caption-icon" />
			{/if}
			<span class="caption-text">
				<span class="title" style:view-transition-name="now-playing-title">
					{current.title}
				</span>
				<span class="artist">{current.artist}</span>
			</span>
			<a class="all-songs" href="/songs#song-{current.videoId}" data-songs-link>
				All songs <IconArrowRight />
			</a>
		</p>
	</div>
{/if}

<style>
	.player {
		width: 100%;
		max-width: 26rem;
	}

	/* The set: a graphite bezel around a rounded screen, controls on the chin. */
	.set {
		position: relative;
		padding: 0.7rem 0.7rem 0;
		border: 1px solid var(--color-border);
		border-radius: 1.1rem;
		background: linear-gradient(
			180deg,
			color-mix(in srgb, var(--color-i) 92%, white),
			var(--color-i) 60%
		);
		box-shadow: inset 0 1px 0 color-mix(in srgb, white 6%, transparent);
		transition: border-color 0.3s ease;
	}

	.playing .set {
		border-color: color-mix(in srgb, var(--color-c) 45%, var(--color-border));
	}

	.screen {
		position: relative;
		/* YouTube requires the player to stay at least 200px tall while it plays;
		   on narrow phones the screen grows taller and the poster crops to fit. */
		/* An explicit width keeps the min-height from widening the screen past
		   its column (aspect-ratio would otherwise grow both sides). */
		width: 100%;
		aspect-ratio: 16 / 9;
		min-height: 200px;
		overflow: hidden;
		border-radius: 0.7rem;
		background-color: #000;
		line-height: 0;
	}

	.poster,
	.host,
	.host :global(iframe),
	.screen-button,
	.static {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	.poster {
		object-fit: cover;
	}

	.host :global(iframe) {
		display: block;
		border: 0;
	}

	/* Glass: faint scanlines and a vignette over the poster. Lifted once the real
	   video is on screen. */
	.screen::after {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background:
			radial-gradient(
				ellipse at center,
				transparent 55%,
				color-mix(in srgb, black 55%, transparent)
			),
			repeating-linear-gradient(
				0deg,
				color-mix(in srgb, black 22%, transparent) 0 1px,
				transparent 1px 3px
			);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, black 60%, transparent);
		border-radius: inherit;
		transition: opacity 0.4s ease;
	}

	.screen.started::after {
		opacity: 0;
	}

	.static {
		z-index: 1;
		pointer-events: none;
		opacity: 0;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='90'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
		background-size: 160px 90px;
	}

	.static.on {
		animation: tune 0.32s steps(4) both;
	}

	@keyframes tune {
		0% {
			opacity: 0.95;
			background-position: 0 0;
		}
		50% {
			opacity: 0.7;
			background-position: -40px 30px;
		}
		100% {
			opacity: 0;
			background-position: 30px -20px;
		}
	}

	.screen-button {
		z-index: 2;
		display: grid;
		place-items: center;
		padding: 0;
		border: none;
		background: none;
		cursor: pointer;
	}

	.screen-button:focus-visible {
		outline: 2px solid var(--color-c);
		outline-offset: -4px;
		border-radius: inherit;
	}

	.play-badge {
		display: grid;
		place-items: center;
		width: 3.25rem;
		height: 3.25rem;
		border-radius: 50%;
		background-color: color-mix(in srgb, var(--color-c) 92%, transparent);
		color: var(--color-on-accent);
		font-size: 1.75rem;
		line-height: 1;
		box-shadow: 0 4px 18px color-mix(in srgb, black 45%, transparent);
		transition:
			transform 0.12s ease,
			background-color 0.12s ease;
	}

	.screen-button:hover .play-badge {
		background-color: var(--color-h);
		transform: scale(1.06);
	}

	.panel {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.45rem 0.1rem 0.45rem 0.35rem;
	}

	.channel {
		font-family: var(--font-mono);
		font-size: 0.8rem;
		letter-spacing: 0.04em;
		color: var(--color-muted);
		transition:
			color 0.3s ease,
			text-shadow 0.3s ease;
	}

	.playing .channel {
		color: var(--color-c);
		text-shadow: 0 0 8px color-mix(in srgb, var(--color-c) 60%, transparent);
	}

	.transport {
		display: flex;
		align-items: center;
		gap: 0.1em;
	}

	.transport button {
		display: flex;
		align-items: center;
		padding: 0.2em 0.3em;
		border: none;
		border-radius: 0.25em;
		background: none;
		color: var(--color-l);
		font-size: 1.35em;
		line-height: 1;
		cursor: pointer;
		transition: color 0.12s ease;
	}

	.transport button:hover,
	.transport button.active {
		color: var(--color-h);
	}

	.playlist {
		position: absolute;
		bottom: calc(100% + 0.35rem);
		right: 0;
		width: min(20rem, 100%);
		z-index: 10;
		list-style: none;
		margin: 0;
		padding: 0.25rem;
		/* No taller than the screen (200px minimum), so it never spills past the set. */
		max-height: 200px;
		overflow-y: auto;
		background-color: var(--color-i);
		border: 1px solid var(--color-border);
		border-radius: 0.5em;
		box-shadow: 0 12px 30px rgba(0, 0, 0, 0.55);
	}

	.track {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 0.7em;
		padding: 0.4rem 0.5rem;
		background: none;
		border: none;
		border-radius: 0.25em;
		color: var(--color-l);
		cursor: pointer;
		text-align: left;
		transition: background-color 0.12s ease;
	}

	.track:hover,
	.track.active {
		background-color: var(--color-j);
	}

	.track-channel {
		flex-shrink: 0;
		font-family: var(--font-mono);
		font-size: 0.75em;
		color: var(--color-muted);
	}

	.track.active .track-channel,
	.track.active .track-title {
		color: var(--color-c);
	}

	.track-text {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.track-title {
		font-size: 0.85em;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.track-artist {
		font-size: 0.72em;
		color: var(--color-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.caption {
		display: flex;
		align-items: center;
		gap: 0.6em;
		margin: 0.75rem 0 0;
		padding-left: 0.35rem;
	}

	.caption :global(.caption-icon) {
		flex-shrink: 0;
		color: var(--color-c);
	}

	.caption-text {
		display: flex;
		flex-direction: column;
		min-width: 0;
		line-height: 1.3;
	}

	.title {
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.artist {
		font-size: 0.88em;
		color: var(--color-muted);
	}

	.all-songs {
		flex-shrink: 0;
		align-self: flex-start;
		margin-left: auto;
		display: inline-flex;
		align-items: center;
		gap: 0.25em;
		font-size: 0.85em;
		color: var(--color-muted);
		text-decoration: none;
		transition: color 0.12s ease;
	}

	.all-songs:hover {
		color: var(--color-h);
	}

	.all-songs :global(svg) {
		transition: transform 0.15s ease;
	}

	.all-songs:hover :global(svg) {
		transform: translateX(2px);
	}

	.equalizer {
		display: inline-flex;
		flex-shrink: 0;
		align-items: flex-end;
		gap: 2px;
		height: 1em;
		width: 1.1em;
	}

	.equalizer span {
		flex: 1;
		background-color: var(--color-c);
		border-radius: 1px;
		transform-origin: bottom;
		animation: bounce 0.9s ease-in-out infinite;
	}

	.equalizer span:nth-child(1) {
		animation-delay: -0.6s;
	}

	.equalizer span:nth-child(2) {
		animation-delay: -0.2s;
	}

	.equalizer span:nth-child(3) {
		animation-delay: -0.45s;
	}

	.equalizer span:nth-child(4) {
		animation-delay: -0.1s;
	}

	@keyframes bounce {
		0%,
		100% {
			height: 25%;
		}
		50% {
			height: 100%;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.equalizer span {
			animation: none;
			height: 60%;
		}

		.static.on {
			animation: none;
		}
	}
</style>
