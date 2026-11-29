<script lang="ts">
	import type { Skill } from '$lib/types/Skill';

	let { skill }: { skill: Skill } = $props();
</script>

<a class="skill" href={skill.url} target="_blank">
	<!-- Build-time SVG from our own icon sets (src/lib/icons.ts), not user input. -->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html skill.iconSvg}
	<span>{skill.name}</span>
</a>

<style>
	.skill {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		color: var(--color-l);
		font-weight: 400;
		text-decoration: none;
		white-space: nowrap;
	}

	.skill :global(.skill-badge-icon) {
		height: 1.15rem;
		width: 1.15rem;
		flex-shrink: 0;
		display: block;
	}

	.skill:hover,
	.skill:focus-visible {
		color: var(--color-h);
		text-decoration: underline;
	}
</style>
