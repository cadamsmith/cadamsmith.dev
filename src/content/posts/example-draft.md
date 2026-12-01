---
title: 'An example draft'
description: 'A draft that renders only under astro dev, so /writing has something to show while it is being built.'
date: 2026-12-01
tags: ['meta']
draft: true
---

This post exists so `npm run dev` has a draft to render. Drafts never appear in a build,
before or after `/writing` launches.

## A section

Some text with `inline code`, a [link](https://cadamsmith.dev), and a list:

- one
- two

> A blockquote.

```ts
export const answer: number = 42;
```

## Code blocks

A filename caption, with lines 2 and 4 highlighted from the meta string:

```ts title="src/lib/example.ts" {2,4}
export function greet(name: string): string {
	const trimmed = name.trim();
	// Fall back when the name is empty.
	return trimmed ? `Hello, ${trimmed}` : 'Hello';
}
```

A highlight from a comment, and a diff:

```ts title="astro.config.ts"
export default defineConfig({
	site: 'https://cadamsmith.dev', // [!code highlight]
	integrations: [svelte()], // [!code --]
	integrations: [svelte(), sitemap()] // [!code ++]
});
```

A long line, which scrolls inside the block instead of widening the page:

```razor title="Views/Shared/_Layout.cshtml"
<script-bundle name="~/bundles/a-bundle-with-a-deliberately-long-name-to-show-horizontal-scrolling" />
```
