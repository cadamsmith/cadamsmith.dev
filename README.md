# 🚀 cadamsmith.dev

[![Deploy](https://github.com/cadamsmith/cadamsmith.dev/actions/workflows/deploy.yml/badge.svg)](https://github.com/cadamsmith/cadamsmith.dev/actions/workflows/deploy.yml)
[![Release](https://img.shields.io/github/v/release/cadamsmith/cadamsmith.dev)](https://github.com/cadamsmith/cadamsmith.dev/releases/latest)
[![Lighthouse](https://img.shields.io/badge/lighthouse-100-brightgreen)](https://github.com/cadamsmith/cadamsmith.dev/actions/workflows/lighthouse.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Personal portfolio site built with **Astro** + **Svelte 5**, deployed on **Cloudflare Pages**.

![site image](./docs/media/site-image.png)

## stack

- [astro](https://astro.build/) — static site generation, file-based routing, content collections
- [svelte 5](https://svelte.dev/) — interactive islands (hero terminal, music player) and static components
- [cloudflare pages](https://pages.cloudflare.com/) — hosting and deployment
- [typescript](https://www.typescriptlang.org/) — throughout

## architecture

All pages are **prerendered at build time** (static output). Only the interactive parts ship
JavaScript, as Svelte islands: the hero terminal (`client:visible`), the music player and a
small easter egg (`client:idle`), and the header brand (`client:load`). Static Svelte
components like the timeline and project cards render to plain HTML with no JS.

Icons are inline SVG and fonts are self-hosted, both resolved at build time. Music player
posters are downloaded and resized at build time, so YouTube isn't contacted until someone
presses play.

Site content is driven by **Astro content collections** in `src/content/`:

| Collection  | Description                                                    |
| ----------- | -------------------------------------------------------------- |
| `skills/`   | Technologies section, grouped                                  |
| `timeline/` | Experience section (work and education); also feeds the resume |
| `projects/` | Project cards                                                  |
| `songs/`    | Music player playlist + `/songs` page (YouTube videos)         |
| `blurbs/`   | Hero and contact section copy                                  |
| `heroTags/` | The line of facts under the hero heading                       |

## local setup

```bash
git clone https://github.com/cadamsmith/cadamsmith.dev.git
cd cadamsmith.dev
npm install
npm run dev
```

## commands

```bash
npm run dev        # Start development server
npm run build      # Build for production (static output to dist/)
npm run preview    # Preview production build
npm run test       # Run Vitest unit tests
npm run lint       # Run Prettier + ESLint checks
npm run format     # Auto-format with Prettier
npm run check      # Astro type checking
npm run resume     # Regenerate resume.pdf from content (local tool; needs Gleam + Typst)
npm run observe    # Record page loads frame by frame to spot flicker / layout shift
npm run lighthouse # Lighthouse category scores (median of 3), fails below 90
```

`observe` and `lighthouse` run against `npm run build && npm run preview`, not the dev server.

## resume generator

The served resume (`public/resume.pdf`) is generated from the site's own content,
so it stays in sync with the rest of the site. A small [Gleam](https://gleam.run)
CLI in `tools/resume/` parses the content collections (`timeline/`, `skills/`,
`projects/`) plus `tools/resume/profile.yaml`, then renders a
[Typst](https://typst.app) template to PDF.

```bash
npm run resume   # writes public/resume.pdf — review the diff before committing
```

This is a **local, on-demand tool** — it needs `gleam` (+ Erlang) and `typst`
installed (`brew install gleam typst`) and is intentionally **not** part of
`npm run build` or CI. See [`tools/resume/README.md`](tools/resume/README.md) for details.
