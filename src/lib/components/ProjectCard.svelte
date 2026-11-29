<script lang="ts">
	import type { Component } from 'svelte';
	import type { Project } from '$lib/types/Project';
	import IconCodeTags from '~icons/mdi/code-tags';
	import IconHammerWrench from '~icons/mdi/hammer-wrench';
	import IconOpenInNew from '~icons/mdi/open-in-new';

	interface Props {
		project: Project;
	}

	let { project }: Props = $props();

	// Friendlier badge text; the enum value (WIP) stays the data + color key.
	const statusLabels: Record<NonNullable<Project['status']>, string> = {
		WIP: 'Building',
		Stable: 'Stable',
		Archived: 'Archived'
	};

	// Optional leading icon per status (construction symbol for in-progress work).
	const statusIcons: Partial<Record<NonNullable<Project['status']>, Component>> = {
		WIP: IconHammerWrench
	};
</script>

<article class="project-card">
	<div class="project-header">
		<span class="project-emoji" aria-hidden="true">{project.emoji}</span>
		<h3 class="project-name">{project.name}</h3>
	</div>

	{#if project.status}
		{@const StatusIcon = statusIcons[project.status]}
		<span class="status-pill status-{project.status.toLowerCase()}">
			{#if StatusIcon}
				<StatusIcon class="status-icon" aria-hidden="true" />
			{/if}
			{statusLabels[project.status]}
		</span>
	{/if}

	<p class="project-description">{project.description}</p>

	<ul class="tech-list" aria-label="Technologies">
		{#each project.technologies as tech (tech)}
			<li class="tech-pill">{tech}</li>
		{/each}
	</ul>

	<div class="project-actions">
		{#if project.githubUrl}
			<a
				class="action-btn code-btn"
				href={project.githubUrl}
				target="_blank"
				rel="noopener noreferrer"
			>
				<IconCodeTags class="iconify-icon" />
				<span>Code</span>
			</a>
		{/if}
		{#if project.liveUrl}
			<a
				class="action-btn live-btn"
				href={project.liveUrl}
				target="_blank"
				rel="noopener noreferrer"
			>
				<IconOpenInNew class="iconify-icon" />
				<span>{project.liveLabel}</span>
			</a>
		{/if}
	</div>
</article>

<style>
	.project-card {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		background-color: var(--color-i);
		border: 1px solid var(--color-border);
		border-radius: 8px;
		padding: 1.25rem;
		height: 100%;
		transition: border-color 0.12s ease;
	}

	.project-card:hover,
	.project-card:focus-within {
		border-color: color-mix(in srgb, var(--color-c) 55%, var(--color-border));
	}

	.project-header {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}

	.project-emoji {
		font-size: 1.4rem;
		line-height: 1;
		flex-shrink: 0;
	}

	.project-name {
		flex: 1;
		font-size: 1rem;
		font-weight: 400;
		font-family: var(--font-mono);
		color: var(--color-l);
		margin: 0;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.status-pill {
		display: inline-flex;
		align-items: center;
		align-self: flex-start;
		gap: 0.3em;
		font-size: 0.75rem;
		font-weight: 500;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		margin-top: -0.25rem;
		color: var(--color-muted);
		border: 1px solid var(--color-border);
	}

	.status-pill :global(.status-icon) {
		font-size: 0.9rem;
	}

	.project-description {
		font-size: 0.93rem;
		line-height: 1.55;
		color: var(--color-l);
		opacity: 0.88;
		margin: 0;
	}

	.tech-list {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.9rem;
		list-style: none;
		padding: 0;
		margin: 0;
		font-size: 0.8rem;
		color: var(--color-muted);
	}

	.project-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.25rem;
		margin-top: auto;
		padding-top: 0.75rem;
		border-top: 1px solid var(--color-border);
	}

	.action-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.88rem;
		font-weight: 500;
		white-space: nowrap;
		text-decoration: none;
	}

	.code-btn {
		color: var(--color-l);
	}

	.action-btn:hover,
	.action-btn:focus-visible {
		color: var(--color-h);
		text-decoration: underline;
	}
</style>
