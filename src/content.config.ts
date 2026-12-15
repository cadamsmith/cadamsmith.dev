import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const skills = defineCollection({
	loader: glob({ pattern: '**/*.yaml', base: './src/content/skills' }),
	schema: z.object({
		name: z.string(),
		group: z.string(),
		order: z.number(),
		icon: z.string(),
		url: z.string(),
		// Resume-only overrides, consumed only by tools/resume; the site ignores them.
		// `resumeName` replaces the display name on the resume; `excludeFromResume`
		// drops the skill from the resume (e.g. to merge two skills into one label).
		resumeName: z.string().optional(),
		excludeFromResume: z.boolean().optional(),
		// Site-only: hides the skill from the Technologies grid while keeping it on
		// the resume (e.g. baseline tools that help with resume keyword matching).
		excludeFromSite: z.boolean().optional()
	})
});

const timeline = defineCollection({
	loader: glob({ pattern: '**/*.yaml', base: './src/content/timeline' }),
	schema: z.object({
		title: z.string(),
		company: z.string(),
		group: z.string(),
		dateRanges: z
			.array(
				z.object({
					startDate: z.union([z.iso.date(), z.literal('PRESENT')]),
					endDate: z.union([z.iso.date(), z.literal('PRESENT')])
				})
			)
			.min(1),
		summary: z.string().optional(),
		bullets: z.array(z.string()).optional(),
		// Resume-only title override, consumed only by tools/resume; the site uses `title`.
		resumeTitle: z.string().optional(),
		// Resume-only note shown in bold beside the title (e.g. an upcoming promotion).
		resumeTitleNote: z.string().optional(),
		order: z.number(),
		url: z.string(),
		location: z.string(),
		coordinates: z.object({
			lat: z.number(),
			lng: z.number()
		})
	})
});

const heroTags = defineCollection({
	loader: glob({ pattern: '**/*.yaml', base: './src/content/heroTags' }),
	schema: z.object({
		label: z.string(),
		icon: z.string(),
		order: z.number(),
		// Makes the tag a link.
		url: z.string().optional()
	})
});

const blurbs = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/blurbs' }),
	schema: z.object({})
});

const songs = defineCollection({
	loader: glob({ pattern: '**/*.yaml', base: './src/content/songs' }),
	schema: z.object({
		title: z.string(),
		artist: z.string(),
		youtubeEmbedUrl: z.string(),
		enabled: z.boolean().default(true)
	})
});

const projects = defineCollection({
	loader: glob({ pattern: '**/*.yaml', base: './src/content/projects' }),
	schema: z.object({
		name: z.string(),
		emoji: z.string(),
		description: z.string(),
		// Resume-only one-line description, consumed only by tools/resume. Falls back to
		// `description` when absent; the site always uses `description`.
		resumeDescription: z.string().optional(),
		technologies: z.array(z.string()).min(1),
		// Resume-only override for the tech tags; the site always uses `technologies`.
		// Consumed only by tools/resume. Falls back to `technologies` when absent.
		resumeTechnologies: z.array(z.string()).min(1).optional(),
		// Omit when the repo is private; the card then shows only the live link.
		githubUrl: z.string().optional(),
		liveUrl: z.string().optional(),
		liveLabel: z.string().optional(),
		status: z.enum(['WIP', 'Stable', 'Archived']).optional(),
		order: z.number(),
		includeInResume: z.boolean().optional(),
		// Site-only: hides the project from the Projects grid (e.g. not ready to show).
		excludeFromSite: z.boolean().optional()
	})
});

// Posts for /writing (#240). Plain Markdown; switch to MDX only when a post needs a component.
const posts = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
	schema: z.object({
		title: z.string(),
		// One-line tagline: shown under the title on /writing and used as the meta description.
		description: z.string(),
		date: z.coerce.date(),
		updated: z.coerce.date().optional(),
		tags: z.array(z.string()).default([]),
		// Drafts render only under `astro dev`, before and after launch.
		draft: z.boolean().default(false)
	})
});

export const collections = { skills, timeline, songs, blurbs, heroTags, projects, posts };
