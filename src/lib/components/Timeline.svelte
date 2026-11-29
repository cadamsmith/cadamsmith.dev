<script lang="ts">
	// Server-rendered only (no client directive): work and education are both
	// listed, so there's nothing to toggle.
	import type { TimelineItem } from '$lib/types/TimelineItem';

	let { timeline } = $props<{ timeline: TimelineItem[] }>();

	const groups = ['Work', 'Education'];

	function formatDate(dateStr: string): string {
		if (dateStr === 'PRESENT') return 'Present';
		const [year, month] = dateStr.split('-').map(Number);
		return new Date(year, month - 1).toLocaleDateString('en-US', {
			month: 'short',
			year: 'numeric'
		});
	}
</script>

{#each groups as group (group)}
	{@const items = timeline.filter((item: TimelineItem) => item.group === group)}
	{#if items.length > 0}
		<div class="group">
			<h3 class="group-label">{group}</h3>
			<ol class="entries">
				{#each items as item (item.order)}
					<li class="entry">
						<div class="dates">
							{#each item.dateRanges as range, i (i)}
								<span>{formatDate(range.startDate)} – {formatDate(range.endDate)}</span>
							{/each}
						</div>
						<div class="body">
							<h4 class="company">
								<a href={item.url} target="_blank">{item.company}</a>
							</h4>
							<p class="role">
								{item.title}<span class="location">· {item.location}</span>
							</p>
							{#if item.summary}
								<p class="summary">{item.summary}</p>
							{/if}
							{#if item.highlights.length > 0}
								<ul class="highlights">
									{#each item.highlights as highlight, i (i)}
										<li>{highlight}</li>
									{/each}
								</ul>
							{/if}
						</div>
					</li>
				{/each}
			</ol>
		</div>
	{/if}
{/each}

<style>
	.group + .group {
		margin-top: 2.5rem;
	}

	.group-label {
		font-size: 0.95rem;
		font-weight: 500;
		color: var(--color-muted);
		margin: 0 0 1rem;
	}

	.entries {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.entry {
		display: grid;
		grid-template-columns: 11rem minmax(0, 1fr);
		column-gap: 2rem;
		padding: 1.1rem 0;
	}

	.entry + .entry {
		border-top: 1px solid var(--color-border);
	}

	.dates {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		font-size: 0.85rem;
		color: var(--color-muted);
		font-variant-numeric: tabular-nums;
		padding-top: 0.2rem;
	}

	.company {
		font-size: 1.1rem;
		font-weight: 600;
		margin: 0;
	}

	.company a {
		color: var(--color-l);
		font-weight: inherit;
		text-decoration: none;
	}

	.company a:hover {
		color: var(--color-h);
		text-decoration: underline;
	}

	p {
		margin: 0;
	}

	.role {
		margin-top: 0.15rem;
		color: var(--color-l);
		opacity: 0.85;
	}

	.location {
		margin-left: 0.3em;
		color: var(--color-muted);
	}

	.summary {
		margin-top: 0.6rem;
		color: var(--color-l);
		max-width: 65ch;
	}

	.highlights {
		margin: 0.5rem 0 0;
		padding-left: 1.1rem;
		color: var(--color-muted);
		line-height: 1.5;
		max-width: 65ch;
	}

	.highlights li + li {
		margin-top: 0.3rem;
	}

	@media (max-width: 700px) {
		.entry {
			grid-template-columns: minmax(0, 1fr);
			row-gap: 0.3rem;
		}

		.dates {
			flex-direction: row;
			flex-wrap: wrap;
			column-gap: 0.75rem;
			padding-top: 0;
		}
	}
</style>
