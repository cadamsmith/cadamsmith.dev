<script lang="ts">
	import type { Snippet } from 'svelte';

	// The badges are server-rendered once per group and passed in as children
	// (`[data-group]` elements, non-default groups `hidden`); this island only owns
	// the tabs and toggles which group is shown. Keeping the badges out of props
	// avoids shipping every skill's inline SVG twice (HTML + island props).
	let { groups, children }: { groups: string[]; children?: Snippet } = $props();

	// svelte-ignore state_referenced_locally
	let currentGroup = $state(groups[0] ?? '');
	let listEl = $state<HTMLDivElement>();

	$effect(() => {
		for (const el of listEl?.querySelectorAll<HTMLElement>('[data-group]') ?? []) {
			el.hidden = el.dataset.group !== currentGroup;
		}
	});

	// Sliding indicator under the active tab.
	let tabEls = $state<HTMLButtonElement[]>([]);
	let indicator = $state({ left: 0, width: 0 });
	// Until the indicator is measured (server HTML, pre-hydration) the active tab
	// paints its own identical pill, so there's nothing to pop or slide in.
	let measured = $state(false);
	// Only slide when the user switches tabs; initial placement, font-swap and
	// resize re-measures snap into place instead of animating.
	let animate = $state(false);

	function select(group: string): void {
		animate = true;
		currentGroup = group;
	}

	$effect(() => {
		const index = groups.indexOf(currentGroup);
		const move = () => {
			const el = tabEls[index];
			if (!el) return;
			indicator = { left: el.offsetLeft, width: el.offsetWidth };
			measured = true;
		};
		const snap = () => {
			animate = false;
			move();
		};
		move();
		// Web-font swap and viewport changes shift tab widths — re-measure. Only wait
		// on fonts while they're still loading: once loaded, `ready` resolves at once
		// and would cancel a click's slide mid-flight.
		if (document.fonts && document.fonts.status !== 'loaded')
			document.fonts.ready.then(snap);
		window.addEventListener('resize', snap);
		return () => window.removeEventListener('resize', snap);
	});
</script>

<div class="skills">
	<div class="switcher" role="group" aria-label="Filter skills by group">
		<div class="rail" class:measured class:animate>
			{#each groups as group, i (group)}
				<button
					bind:this={tabEls[i]}
					type="button"
					class="tab"
					class:active={group === currentGroup}
					aria-pressed={group === currentGroup}
					onclick={() => select(group)}
				>
					{group}
				</button>
			{/each}
			<span
				class="indicator"
				style="transform: translateX({indicator.left}px); width: {indicator.width}px"
				aria-hidden="true"
			></span>
		</div>
	</div>

	<div bind:this={listEl}>
		{@render children?.()}
	</div>
</div>

<style>
	.switcher {
		overflow-x: auto;
		scrollbar-width: none;
		margin-bottom: 1.25rem;
	}

	.switcher::-webkit-scrollbar {
		display: none;
	}

	/* Segmented control: an inset track (darker than the surface it sits on) with
	   a sliding glass thumb behind the active tab. */
	.rail {
		position: relative;
		display: inline-flex;
		gap: 0.25rem;
		padding: 0.3rem;
		background: var(--color-b);
		border: 1px solid var(--color-border);
		border-radius: 999px;
	}

	.tab {
		appearance: none;
		background: none;
		border: none;
		cursor: pointer;
		font-family: inherit;
		font-size: 0.9rem;
		font-weight: 500;
		padding: 0.4rem 0.95rem;
		border-radius: 999px;
		color: var(--color-muted);
		white-space: nowrap;
		position: relative;
		z-index: 1;
		transition: color 0.16s ease;
	}

	.tab:hover {
		color: var(--color-l);
	}

	.tab.active {
		color: var(--color-h);
		font-weight: 600;
	}

	.tab:focus-visible {
		outline: 2px solid var(--color-h);
		outline-offset: 3px;
		border-radius: 999px;
	}

	.indicator {
		position: absolute;
		top: 0.3rem;
		bottom: 0.3rem;
		left: 0;
		z-index: 0;
		background: var(--color-j);
		border-radius: 999px;
		box-shadow:
			inset 0 0 0 1px rgba(96, 208, 255, 0.22),
			0 4px 14px -6px rgba(96, 208, 255, 0.4);
		will-change: transform, width;
	}

	.rail:not(.measured) .indicator {
		visibility: hidden;
	}

	/* Same pill as .indicator, drawn on the active tab before hydration. Desktop
	   only: on mobile the indicator is hidden and tabs style themselves. */
	@media (min-width: 801px) {
		.rail:not(.measured) .tab.active {
			background: var(--color-j);
			box-shadow:
				inset 0 0 0 1px rgba(96, 208, 255, 0.22),
				0 4px 14px -6px rgba(96, 208, 255, 0.4);
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.rail.animate .indicator {
			transition:
				transform 0.28s cubic-bezier(0.4, 0, 0.2, 1),
				width 0.28s cubic-bezier(0.4, 0, 0.2, 1);
		}
	}

	.skills :global(.skills-list) {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		grid-gap: 0.4rem;
		grid-auto-flow: dense;
	}

	.skills :global(.skills-list[hidden]) {
		display: none;
	}

	@media (max-width: 600px) {
		.skills :global(.skills-list) {
			grid-template-columns: repeat(4, 1fr);
		}
	}

	/* On mobile the long labels wrap, so drop the single-row track + sliding
	   thumb and give each group a standalone pill. The active pill keeps the
	   same glass vocabulary as the desktop thumb (tinted fill, cyan border and
	   glow) rather than a loud solid fill. */
	@media (max-width: 800px) {
		.switcher {
			overflow-x: visible;
		}

		.rail {
			flex-wrap: wrap;
			width: 100%;
			gap: 0.5rem;
			padding: 0;
			background: transparent;
			border: none;
		}

		.indicator {
			display: none;
		}

		.tab {
			background: var(--color-i);
			border: 1px solid var(--color-border);
			transition:
				color 0.16s ease,
				background-color 0.16s ease,
				border-color 0.16s ease,
				box-shadow 0.16s ease;
		}

		.tab.active {
			color: var(--color-h);
			background: var(--color-j);
			border-color: var(--color-h);
			box-shadow:
				inset 0 0 0 1px rgba(96, 208, 255, 0.2),
				0 2px 12px -4px rgba(96, 208, 255, 0.4);
		}
	}
</style>
