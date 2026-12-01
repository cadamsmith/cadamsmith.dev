<script lang="ts">
	import { onMount, tick, type Component } from 'svelte';
	import IconMagnify from '~icons/mdi/magnify';
	import IconAccount from '~icons/mdi/account-outline';
	import IconCode from '~icons/mdi/code-tags';
	import IconBriefcase from '~icons/mdi/briefcase-outline';
	import IconFolder from '~icons/mdi/folder-outline';
	import IconEmailOutline from '~icons/mdi/email-outline';
	import IconPlaylist from '~icons/mdi/playlist-music';
	import IconHome from '~icons/mdi/home-outline';
	import IconCopy from '~icons/mdi/content-copy';
	import IconEmailFast from '~icons/mdi/email-fast-outline';
	import IconPdf from '~icons/mdi/file-pdf-box';
	import IconPlay from '~icons/mdi/play';
	import IconPause from '~icons/mdi/pause';
	import IconSkipNext from '~icons/mdi/skip-next';
	import IconConsole from '~icons/mdi/console';
	import IconGithub from '~icons/mdi/github';
	import IconLinkedin from '~icons/mdi/linkedin';
	import IconSource from '~icons/mdi/source-branch';
	import IconExternal from '~icons/mdi/arrow-top-right';
	import IconReturn from '~icons/mdi/keyboard-return';
	import IconCheck from '~icons/mdi/check';
	import IconWriting from '~icons/mdi/text-box-outline';
	import { fuzzyMatch, type CommandPost, type CommandProject } from '../commands';
	import * as site from '../siteActions';
	import { siteResources } from '../../config/siteResources';

	// `posts` is empty while /writing isn't built, which leaves out every writing item.
	const { projects, posts = [] }: { projects: CommandProject[]; posts?: CommandPost[] } =
		$props();

	type Group = 'Navigate' | 'Actions' | 'Projects' | 'Posts' | 'Links';

	interface Item {
		id: string;
		group: Group;
		label: string;
		subtitle?: string;
		/** Extra words to match on that aren't shown. */
		keywords?: string;
		icon: Component | string;
		external?: boolean;
		/**
		 * Runs after the palette closes. Return a string instead to keep it open and
		 * flash that text on the row (e.g. "Copied") before closing.
		 */
		run: () => void | Promise<string>;
	}

	interface Result {
		item: Item;
		indices: number[];
	}

	const GROUP_ORDER: Group[] = ['Navigate', 'Actions', 'Projects', 'Posts', 'Links'];
	const SECTION_ICONS: Record<string, Component> = {
		about: IconAccount,
		technologies: IconCode,
		experience: IconBriefcase,
		projects: IconFolder,
		contact: IconEmailOutline
	};

	let dialog: HTMLDialogElement;
	let input: HTMLInputElement;
	let results: HTMLDivElement;

	let isOpen = $state(false);
	let isClosing = $state(false);
	let query = $state('');
	let active = $state(0);
	let items = $state<Item[]>([]);
	let feedback = $state<{ id: string; text: string } | null>(null);
	let modKey = $state('⌘');

	// The sliding highlight behind the active row.
	let highlight = $state({ top: 0, height: 0, visible: false, animate: false });

	const filtered = $derived.by<Result[]>(() => {
		if (!query.trim()) return items.map((item) => ({ item, indices: [] }));
		return items
			.map((item) => {
				const onLabel = fuzzyMatch(query, item.label);
				if (onLabel) return { item, indices: onLabel.indices, score: onLabel.score + 10 };
				const onRest = fuzzyMatch(query, `${item.label} ${item.keywords ?? ''}`);
				return onRest ? { item, indices: [], score: onRest.score } : null;
			})
			.filter((r) => r !== null)
			.sort((a, b) => b.score - a.score);
	});

	// Grouped while browsing; one ranked list while searching.
	const sections = $derived.by(() => {
		if (query.trim()) return [{ name: 'Results', results: filtered }];
		return GROUP_ORDER.map((name) => ({
			name,
			results: filtered.filter((r) => r.item.group === name)
		})).filter((s) => s.results.length > 0);
	});

	// Flat order the arrow keys walk through, matching what's on screen.
	const ordered = $derived(sections.flatMap((s) => s.results));

	function buildItems(): Item[] {
		const onHome = location.pathname === '/';
		const track = site.nowPlaying();
		const list: Item[] = [];

		if (!onHome) {
			list.push({
				id: 'home',
				group: 'Navigate',
				label: 'Home',
				icon: IconHome,
				run: () => site.goToPage('/')
			});
		}
		for (const section of [
			{ id: 'about', label: 'About' },
			{ id: 'technologies', label: 'Technologies', keywords: 'skills stack languages' },
			{
				id: 'experience',
				label: 'Experience',
				keywords: 'work jobs career timeline ukg'
			},
			{ id: 'projects', label: 'Projects', keywords: 'portfolio side' },
			{ id: 'contact', label: 'Contact', keywords: 'reach hire' }
		]) {
			list.push({
				id: `section-${section.id}`,
				group: 'Navigate',
				label: section.label,
				keywords: section.keywords,
				icon: SECTION_ICONS[section.id],
				run: () => site.goToSection(section.id)
			});
		}
		if (posts.length && !location.pathname.startsWith('/writing')) {
			list.push({
				id: 'writing',
				group: 'Navigate',
				label: 'Writing',
				keywords: 'blog posts articles',
				icon: IconWriting,
				run: () => site.goToPage('/writing/')
			});
		}

		if (location.pathname !== '/songs') {
			list.push({
				id: 'songs',
				group: 'Navigate',
				label: 'All songs',
				keywords: 'music playlist youtube',
				icon: IconPlaylist,
				run: () => site.goToPage(site.songsHref())
			});
		}

		list.push(
			{
				id: 'copy-email',
				group: 'Actions',
				label: 'Copy email address',
				subtitle: siteResources.emailAddress,
				icon: IconCopy,
				run: async () =>
					(await site.copyText(siteResources.emailAddress)) ? 'Copied' : "Couldn't copy"
			},
			{
				id: 'send-email',
				group: 'Actions',
				label: 'Send an email',
				keywords: 'contact mail hire',
				icon: IconEmailFast,
				run: () => site.openExternal(`mailto:${siteResources.emailAddress}`)
			},
			{
				id: 'resume',
				group: 'Actions',
				label: 'Open resume',
				keywords: 'cv pdf',
				icon: IconPdf,
				external: true,
				run: () => site.openExternal(siteResources.resumeUrl)
			}
		);
		if (track) {
			list.push(
				{
					id: 'music-toggle',
					group: 'Actions',
					label: track.playing ? 'Pause music' : 'Play music',
					subtitle: `${track.title}, ${track.artist}`,
					keywords: 'song player',
					icon: track.playing ? IconPause : IconPlay,
					run: () => void site.controlMusic('toggle')
				},
				{
					id: 'music-next',
					group: 'Actions',
					label: 'Next track',
					keywords: 'music song skip channel',
					icon: IconSkipNext,
					run: () => void site.controlMusic('next')
				}
			);
		}
		if (site.terminalAvailable()) {
			list.push({
				id: 'terminal',
				group: 'Actions',
				label: 'Open terminal',
				keywords: 'shell console command 2048',
				icon: IconConsole,
				run: site.focusTerminal
			});
		}

		for (const project of projects) {
			if (!project.url) continue;
			const url = project.url;
			list.push({
				id: `project-${project.name}`,
				group: 'Projects',
				label: project.name,
				subtitle: project.description,
				keywords: project.technologies.join(' '),
				icon: project.emoji,
				external: true,
				run: () => site.openExternal(url)
			});
		}

		for (const post of posts) {
			list.push({
				id: `post-${post.slug}`,
				group: 'Posts',
				label: post.title,
				subtitle: post.description,
				keywords: post.slug,
				icon: IconWriting,
				run: () => site.goToPage(`/writing/${post.slug}/`)
			});
		}

		list.push(
			{
				id: 'github',
				group: 'Links',
				label: 'GitHub',
				icon: IconGithub,
				external: true,
				run: () => site.openExternal(siteResources.githubUrl)
			},
			{
				id: 'linkedin',
				group: 'Links',
				label: 'LinkedIn',
				icon: IconLinkedin,
				external: true,
				run: () => site.openExternal(siteResources.linkedInUrl)
			},
			{
				id: 'source',
				group: 'Links',
				label: 'Source for this site',
				keywords: 'repository code astro svelte',
				icon: IconSource,
				external: true,
				run: () => site.openExternal(siteResources.repositoryUrl)
			}
		);
		return list;
	}

	function prefersReducedMotion() {
		return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	async function open() {
		if (isOpen) return;
		items = buildItems();
		query = '';
		active = 0;
		feedback = null;
		highlight = { ...highlight, visible: false, animate: false };
		isOpen = true;
		dialog.showModal();
		input.focus();
		await tick();
		measure(false);
	}

	function close(): Promise<void> {
		if (!isOpen || isClosing) return Promise.resolve();
		if (prefersReducedMotion()) {
			dialog.close();
			return Promise.resolve();
		}
		isClosing = true;
		return new Promise((resolve) => {
			setTimeout(() => {
				dialog.close();
				resolve();
			}, 120);
		});
	}

	function onDialogClose() {
		isOpen = false;
		isClosing = false;
	}

	async function select(result: Result | undefined) {
		if (!result || feedback) return;
		const outcome = result.item.run();
		if (outcome instanceof Promise) {
			feedback = { id: result.item.id, text: await outcome };
			setTimeout(() => void close(), 650);
			return;
		}
		await close();
	}

	// Actions that move focus or the page run once the dialog has closed and
	// handed focus back, so wrap `run` to defer them.
	function deferredSelect(result: Result | undefined) {
		if (!result) return;
		const { item } = result;
		if (item.id === 'copy-email') {
			void select(result);
			return;
		}
		void close().then(() => item.run());
	}

	function measure(animate: boolean) {
		const row = results?.querySelector<HTMLElement>(`[data-index="${active}"]`);
		if (!row) {
			highlight = { ...highlight, visible: false };
			return;
		}
		highlight = { top: row.offsetTop, height: row.offsetHeight, visible: true, animate };
		row.scrollIntoView({ block: 'nearest' });
	}

	function move(delta: number) {
		if (ordered.length === 0) return;
		active = (active + delta + ordered.length) % ordered.length;
		void tick().then(() => measure(true));
	}

	function onInputKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown' || (e.key === 'n' && e.ctrlKey)) {
			e.preventDefault();
			move(1);
		} else if (e.key === 'ArrowUp' || (e.key === 'p' && e.ctrlKey)) {
			e.preventDefault();
			move(-1);
		} else if (e.key === 'Enter') {
			e.preventDefault();
			deferredSelect(ordered[active]);
		}
	}

	function onQueryInput() {
		active = 0;
		void tick().then(() => measure(false));
	}

	function onPointerMove(index: number) {
		if (index === active) return;
		active = index;
		measure(true);
	}

	function onCancel(e: Event) {
		// Escape: play the closing animation instead of vanishing.
		e.preventDefault();
		void close();
	}

	function onDialogClick(e: MouseEvent) {
		// The dialog element itself only receives clicks on the backdrop.
		if (e.target === dialog) void close();
	}

	function isEditable(target: EventTarget | null): boolean {
		if (!(target instanceof HTMLElement)) return false;
		return (
			target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
		);
	}

	onMount(() => {
		if (!/Mac|iPhone|iPad/.test(navigator.platform)) modKey = 'Ctrl';

		function onKeydown(e: KeyboardEvent) {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
				e.preventDefault();
				if (isOpen) void close();
				else void open();
			} else if (e.key === '/' && !isOpen && !isEditable(e.target)) {
				e.preventDefault();
				void open();
			}
		}
		// Delegated so the header's trigger keeps working across page swaps.
		function onClick(e: MouseEvent) {
			if ((e.target as Element | null)?.closest('[data-palette-open]')) void open();
		}
		window.addEventListener('keydown', onKeydown);
		document.addEventListener('click', onClick);
		return () => {
			window.removeEventListener('keydown', onKeydown);
			document.removeEventListener('click', onClick);
		};
	});

	/** Split a label into runs, marking the characters the query matched. */
	function segments(label: string, indices: number[]) {
		const hit = new Set(indices);
		const out: { text: string; match: boolean }[] = [];
		for (let i = 0; i < label.length; i++) {
			const match = hit.has(i);
			const last = out[out.length - 1];
			if (last && last.match === match) last.text += label[i];
			else out.push({ text: label[i], match });
		}
		return out;
	}

	function indexOf(result: Result) {
		return ordered.indexOf(result);
	}
</script>

<dialog
	bind:this={dialog}
	class="palette"
	class:closing={isClosing}
	aria-label="Command palette"
	onclose={onDialogClose}
	oncancel={onCancel}
	onclick={onDialogClick}
>
	<div class="panel">
		<div class="search">
			<IconMagnify class="search-icon" />
			<input
				bind:this={input}
				bind:value={query}
				oninput={onQueryInput}
				onkeydown={onInputKeydown}
				type="text"
				placeholder="Jump to a section, project or action…"
				role="combobox"
				aria-expanded="true"
				aria-controls="palette-results"
				aria-activedescendant={ordered[active]
					? `palette-${ordered[active].item.id}`
					: undefined}
				autocomplete="off"
				spellcheck="false"
			/>
			<kbd>esc</kbd>
		</div>

		<div class="results" bind:this={results}>
			{#if ordered.length > 0}
				<span
					class="highlight"
					class:visible={highlight.visible}
					class:animate={highlight.animate}
					style:transform="translateY({highlight.top}px)"
					style:height="{highlight.height}px"
					aria-hidden="true"
				></span>
			{/if}

			<div id="palette-results" role="listbox" aria-label="Commands">
				{#each sections as section (section.name)}
					<div role="group" aria-labelledby="palette-group-{section.name}">
						<div class="group-label" id="palette-group-{section.name}">
							{section.name}
						</div>
						{#each section.results as result (result.item.id)}
							{@const index = indexOf(result)}
							{@const item = result.item}
							<!-- svelte-ignore a11y_click_events_have_key_events (keys handled on the input) -->
							<div
								class="option"
								class:active={index === active}
								id="palette-{item.id}"
								role="option"
								aria-selected={index === active}
								tabindex="-1"
								data-index={index}
								onpointermove={() => onPointerMove(index)}
								onclick={() => deferredSelect(result)}
							>
								<span class="option-icon" aria-hidden="true">
									{#if typeof item.icon === 'string'}
										{item.icon}
									{:else}
										<item.icon />
									{/if}
								</span>
								<span class="option-text">
									<span class="option-label">
										{#if feedback?.id === item.id}
											<span class="feedback"><IconCheck /> {feedback.text}</span>
										{:else}
											{#each segments(item.label, result.indices) as part, i (i)}
												{#if part.match}<mark>{part.text}</mark>{:else}{part.text}{/if}
											{/each}
										{/if}
									</span>
									{#if item.subtitle}
										<span class="option-subtitle">{item.subtitle}</span>
									{/if}
								</span>
								<span class="option-hint" aria-hidden="true">
									{#if query.trim()}<span class="option-group">{item.group}</span>{/if}
									{#if item.external}
										<IconExternal class="hint-external" />
									{:else}
										<IconReturn class="hint-return" />
									{/if}
								</span>
							</div>
						{/each}
					</div>
				{/each}
			</div>

			{#if ordered.length === 0}
				<p class="empty">Nothing matches “{query}”</p>
			{/if}
		</div>

		<footer>
			<span><kbd>↑</kbd><kbd>↓</kbd> move</span>
			<span><kbd>↵</kbd> select</span>
			<span class="footer-end"><kbd>{modKey}</kbd><kbd>K</kbd> toggle</span>
		</footer>
	</div>
</dialog>

<style>
	.palette {
		width: min(36rem, calc(100vw - 2rem));
		max-height: min(32rem, calc(100vh - 6rem));
		margin: 12vh auto auto;
		padding: 0;
		border: 1px solid var(--color-border);
		border-radius: 0.9rem;
		background: color-mix(in srgb, var(--color-i) 94%, transparent);
		color: var(--color-l);
		box-shadow:
			0 24px 60px rgba(0, 0, 0, 0.6),
			0 0 0 1px color-mix(in srgb, white 4%, transparent) inset;
		overflow: hidden;
		font-family: var(--font-sans);
	}

	.palette::backdrop {
		background: rgb(5 6 8 / 0.55);
		backdrop-filter: blur(3px);
	}

	.palette[open] {
		display: flex;
		animation: palette-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
	}

	.palette[open]::backdrop {
		animation: backdrop-in 0.2s ease;
	}

	.palette.closing {
		animation: palette-out 0.12s ease forwards;
	}

	.palette.closing::backdrop {
		animation: backdrop-out 0.12s ease forwards;
	}

	@keyframes palette-in {
		from {
			opacity: 0;
			transform: translateY(-10px) scale(0.98);
		}
	}

	@keyframes palette-out {
		to {
			opacity: 0;
			transform: translateY(-6px) scale(0.985);
		}
	}

	@keyframes backdrop-in {
		from {
			opacity: 0;
		}
	}

	@keyframes backdrop-out {
		to {
			opacity: 0;
		}
	}

	.panel {
		display: flex;
		flex-direction: column;
		width: 100%;
		min-height: 0;
	}

	.search {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		padding: 0.95rem 1.1rem;
		border-bottom: 1px solid var(--color-border);
	}

	.search :global(.search-icon) {
		flex-shrink: 0;
		font-size: 1.25rem;
		color: var(--color-muted);
	}

	.search input {
		flex: 1;
		min-width: 0;
		border: none;
		outline: none;
		background: none;
		color: var(--color-l);
		font: inherit;
		font-size: 1.05rem;
	}

	.search input::placeholder {
		color: var(--color-muted);
		opacity: 0.8;
	}

	kbd {
		display: inline-grid;
		place-items: center;
		min-width: 1.5em;
		padding: 0.1em 0.4em;
		border: 1px solid var(--color-border);
		border-bottom-width: 2px;
		border-radius: 0.3em;
		background-color: var(--color-j);
		color: var(--color-muted);
		font-family: var(--font-mono);
		font-size: 0.72rem;
		line-height: 1.4;
	}

	.results {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.4rem;
		scroll-padding: 0.4rem;
	}

	.highlight {
		position: absolute;
		top: 0;
		left: 0.4rem;
		right: 0.4rem;
		border-radius: 0.55rem;
		background-color: var(--color-j);
		box-shadow: inset 2px 0 0 var(--color-c);
		opacity: 0;
		pointer-events: none;
	}

	.highlight.visible {
		opacity: 1;
	}

	.highlight.animate {
		transition:
			transform 0.16s cubic-bezier(0.2, 0.9, 0.3, 1),
			height 0.16s cubic-bezier(0.2, 0.9, 0.3, 1);
	}

	.group-label {
		padding: 0.7rem 0.75rem 0.35rem;
		color: var(--color-muted);
		font-size: 0.72rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.option {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.8rem;
		padding: 0.55rem 0.75rem;
		border-radius: 0.55rem;
		cursor: pointer;
		outline: none;
	}

	.option-icon {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 1.9rem;
		height: 1.9rem;
		border: 1px solid var(--color-border);
		border-radius: 0.45rem;
		background-color: var(--color-b);
		color: var(--color-muted);
		font-size: 1.05rem;
		line-height: 1;
		transition:
			color 0.12s ease,
			border-color 0.12s ease;
	}

	.option.active .option-icon {
		color: var(--color-c);
		border-color: color-mix(in srgb, var(--color-c) 35%, var(--color-border));
	}

	.option-text {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
	}

	.option-label {
		font-weight: 500;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.option-label mark {
		background: none;
		color: var(--color-c);
		font-weight: 700;
	}

	.option-subtitle {
		color: var(--color-muted);
		font-size: 0.8rem;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.feedback {
		display: inline-flex;
		align-items: center;
		gap: 0.3em;
		color: var(--color-c);
		animation: feedback-in 0.2s ease;
	}

	@keyframes feedback-in {
		from {
			opacity: 0;
			transform: translateY(3px);
		}
	}

	.option-hint {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		flex-shrink: 0;
		color: var(--color-muted);
		opacity: 0;
		transform: translateX(-4px);
		transition:
			opacity 0.12s ease,
			transform 0.12s ease;
	}

	.option.active .option-hint {
		opacity: 1;
		transform: none;
	}

	.option-group {
		font-size: 0.72rem;
	}

	.empty {
		margin: 0;
		padding: 2rem 1rem;
		text-align: center;
		color: var(--color-muted);
	}

	footer {
		display: flex;
		gap: 1.1rem;
		padding: 0.6rem 1.1rem;
		border-top: 1px solid var(--color-border);
		color: var(--color-muted);
		font-size: 0.75rem;
	}

	footer span {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}

	.footer-end {
		margin-left: auto;
	}

	@media (max-width: 600px) {
		.palette {
			margin-top: 1rem;
		}

		footer {
			display: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.palette[open],
		.palette[open]::backdrop,
		.feedback {
			animation: none;
		}

		.highlight.animate,
		.option-hint {
			transition: none;
		}
	}
</style>
