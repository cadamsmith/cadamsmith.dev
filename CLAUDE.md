# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start development server
npm run build      # Build for production (static output to dist/)
npm run preview    # Preview production build
npm run test       # Run Vitest unit tests
npm run test:e2e   # Playwright smoke tests against the built site (run `npm run build` first)
npm run lint       # Run Prettier + ESLint checks
npm run format     # Auto-format with Prettier
npm run check      # Astro type checking
npm run resume     # Regenerate the resume PDF from content (local tool; needs Gleam + Typst)
npm run resume:check # Fail if the resume PDF is stale (runs in CI as ci_resume)
npm run observe    # Record page loads at up to 60fps to spot flicker / pop-in / layout shift
npm run lighthouse # Lighthouse category scores (median of 3), fails below 90
```

`npm run test`, `npm run lint`, and `npm run check` are the main quality gates.

`npm run test:e2e` (`e2e/*.e2e.ts`, `playwright.config.ts`) serves `dist/` with `astro
preview` and checks that the pages return 200 (and an unknown path 404), every island
hydrates, and nothing logs an error or requests a third party before user interaction. It
runs in CI as `ci_e2e`. First time locally: `npx playwright install chromium`.

### UX / performance tooling (`tools/observe/`)

Both tools need `npm run build && npm run preview` running first (default URL
`http://localhost:4321/`). Don't measure `npm run dev`: Vite injects CSS via JS there,
so it shows a flash of unstyled content production doesn't have.

- `npm run observe -- [--scenario load|scroll|refresh|songs] [--mobile] [--net slow4g] [--cpu 4]`
  captures every painted frame (CDP screencast) plus a Chrome trace and layout-shift
  sources into `.observe/<timestamp>/<scenario>/` (`frames/`, `video.mp4`,
  `manifest.json`, `metrics.json`). Use `--url https://cadamsmith.dev/` to compare
  against production. Throttle to see font swaps and late hydration. `refresh` reloads
  scrolled to the bottom, where the music player paints before it hydrates.
- `npm run lighthouse -- [--url …] [--desktop] [--runs n]` prints category medians
  and lab metrics. The `Lighthouse` workflow runs it on every PR (mobile, `/`,
  `/songs`, `/writing/` and one post) and posts the scores as a sticky comment; performance is informational in
  CI because shared runners are noisy.

Current baseline: 100 in all four categories on `/`, `/writing/` and the
`keep-your-bundle-urls` post (mobile and desktop). `/songs` is 100
except mobile performance at 99 (LCP is the first of 20 build-time posters; a YouTube
embed loads only when a card is clicked). Keep it at 90+.

### Link checker (`.github/workflows/links.yml`)

Runs weekly (and on `workflow_dispatch`, not on PRs). It checks that each song's YouTube
video still exists, via oEmbed (`tools/links/youtube.ts`, `node tools/links/youtube.ts`
locally). It then builds the site and runs lychee over `dist/`. Root-relative links are
resolved against `dist/`; LinkedIn and npm are skipped because they block bots. Problems
go into one open `Broken links` issue, which each run updates and the next clean run
closes. A removed video also fails `npm run build`, because its poster is fetched at
build time, so a deploy after a video disappears will fail until the song is removed.

### Resume generator (`tools/resume/`)

`npm run resume` runs a local **Gleam** CLI that reads the content collections
(`src/content/timeline`, `skills`, `projects`) plus `tools/resume/profile.yaml`
and renders a resume via a **Typst** template. Output is written directly to
the served asset `public/resume.pdf` (review the diff before committing).
Requires `gleam` (+Erlang)
and `typst` installed locally — it is intentionally **not** part of `npm run build`.
`generate` also writes `tools/resume/resume.lock`, a hash of the resume inputs and the
PDF; the required `ci_resume` check (`npm run resume:check`) fails when content, the
template or the PDF has changed without regenerating, so commit the PDF and lock together. The template fails
the build if the resume runs past one page. Timeline entries carry an optional `bullets` field consumed only by this
tool. See `tools/resume/README.md`.

## GitHub issues

Open issues are the backlog, and each one should describe the current state of the repo,
not how things were when it was filed.

- **Before starting an issue**, check it against the code. If part of it is already done
  or the plan has changed, edit the issue body first.
- **When a PR completes an issue**, reference it with `Fixes #n` so it closes on merge.
  When a PR does only part of an issue, update the issue body to say what's left.
- **Close issues that no longer apply**, with a comment saying why: already done,
  superseded, or not planned. Don't leave "maybe someday" notes open without a trigger
  for doing them.
- **When you notice work outside the current task** (a bug, debt, a follow-up), file an
  issue rather than leaving a TODO in the code.

## Architecture

Personal portfolio site built with **Astro** + **Svelte 5** islands, deployed to **Cloudflare Pages** as static files (no adapter). Output mode is `static` — all pages are prerendered at build time, and CSS is inlined into the HTML (`build.inlineStylesheets: 'always'`).

### Content & Data Flow

Site content lives in `src/content/`, managed by **Astro content collections** (schema in `src/content.config.ts`). Collections with prose (`posts`, `blurbs`) are markdown; the data-only ones (`skills`, `timeline`, `projects`, `songs`, `heroTags`) are one `.yaml` file per entry:

- `skills/` — skill entries (name, group, order, `icon` as an Iconify name like `devicon:python`, url)
- `timeline/` — work/education entries (title, company, group, dateRanges, location, coordinates, summary, bullets)
- `projects/` — project cards (name, emoji, description, technologies, links, status)
- `songs/` — music player playlist + `/songs` page (YouTube embed URLs)
- `blurbs/` — hero and contact copy; `heroTags/` — the info tags under the hero heading
- `posts/` — `/writing` posts (title, description, date, updated, tags, draft)

Several fields (`resumeName`, `excludeFromResume`, `excludeFromSite`, `resumeTitle`,
`resumeTitleNote`, `resumeTechnologies`, `resumeDescription`, `includeInResume`, `bullets`) exist for the resume generator; see
the comments in `src/content.config.ts`. After content changes, consider `npm run resume`.

Site-wide config (social links, email, resume URL) is in `src/config/siteResources.ts`.

Pages load content via `getCollection()` in Astro frontmatter — no API routes needed.

### Project structure

- `src/pages/` — Astro file-based routing (`index.astro`, `songs.astro`, `404.astro`, `writing/`)
- `src/pages/writing/` — the `/writing` section: post list, posts, tags and the RSS feed (`rss.xml.ts`). Its shared components and the Markdown/Shiki plugins live in `src/writing/`. Posts live in `src/content/posts/`; `draft: true` posts render only in dev. CI checks that the section, feed and posts are built and in the sitemap, and that no draft is.
- `src/layouts/` — BaseLayout.astro (HTML shell, head + fonts + meta description, Header/Footer, View Transitions)
- `src/components/` — Astro components (Header.astro, Footer.astro, Icon.astro, QuelvoCard.astro)
- `src/lib/components/` — Svelte 5 components used as islands (`$props()`, `$state()` runes)
- `src/lib/types/` — TypeScript interfaces for Project, Skill, TimelineItem, plus Option/Maybe utilities
- `src/styles/global.scss` — global SCSS with CSS custom properties (`--color-a` through `--color-l`)
- `src/content/` — markdown content files (source of truth for all portfolio data)
- `public/` — static assets (`images/`, `resume.pdf`, `robots.txt`, `_headers`)

### Svelte Islands

Only interactive components are islands: TerminalWidget (`client:visible`), NavBrand (`client:load`), MoroccoEasterEgg (`client:idle`), MusicPlayer (`client:idle`; server-renders the first track, shuffles on mount) and CommandPalette (`client:idle` + `transition:persist` in BaseLayout; ⌘K / Ctrl+K / `/`, or the header's "Jump to" chip).

The terminal and the command palette share one command layer: pure helpers (sections, fuzzy match, autosuggest) in `src/lib/commands.ts` and page side effects in `src/lib/siteActions.ts`. Posts reach both as `CommandPost`s (palette: a "Writing" entry and a "Posts" group, passed from BaseLayout; terminal: `ls posts`, `cat <post>`, passed from index.astro), and `SECTIONS` includes `writing` (the home page's latest-posts section). Islands talk to each other through window CustomEvents (`music:control`, `terminal:focus`, `morocco:reveal`), not imports. When adding a section or an action, wire it into both surfaces.

The music player morphs into its track's card on `/songs` (view transition names `now-playing` / `now-playing-title`, set on the incoming page in an `astro:before-swap` listener in MusicPlayer). Keep the `song-<videoId>` ids and `.song-frame` / `.song-title` classes on `/songs` cards. Svelte components with no interactivity (Timeline, ProjectCard, SkillBadge) are rendered without a `client:*` directive, so they ship no JS. Header and Footer are Astro components.

Guidelines that keep the page free of pop-in (verify with `npm run observe`):

- **Render the initial state on the server.** Anything visible before hydration
  should already be in the SSR HTML, not appear when the island mounts. E.g. the hero
  terminal's opening `whoami` output is built in `index.astro` and passed as a prop.
- **Don't hydrate what isn't interactive.** Leave the `client:*` directive off static
  Svelte components rather than shipping their props (and inline SVGs) to the client.
- **Load third parties on demand.** The YouTube API loads on the music player's first
  play click (via `youtube-nocookie.com`), not on page load or scroll. Its poster
  thumbnails are fetched and resized at build time (`getImage` in `index.astro`,
  `image.domains` in `astro.config.ts`), so they're served from this domain.
- **Animate on user action only**, not on mount or font-swap re-measures.

### Icons

Icons are inline SVG rendered at build time — no runtime icon fetching or `<iconify-icon>`.

- Astro files: `<Icon name="mdi:email" class="iconify-icon" />` (`src/components/Icon.astro` → `src/lib/icons.ts`, server-only).
- Svelte islands with fixed icons: `import IconEmail from '~icons/mdi/email'` (`unplugin-icons`, compiled per component).
- Data-driven icons (e.g. skills): resolve with `iconSvg()` in Astro frontmatter and render the string.
- Available sets are the installed `@iconify-json/*` packages registered in `src/lib/icons.ts` (devicon, gcp, mdi, simple-icons, skill-icons). An unknown icon name fails the build; to use a new set, install `@iconify-json/<set>` and register it.
- Svelte scoped styles don't reach a child icon component's `<svg>`; target it with `:global(.class)`.

### Fonts

Rubik (variable) and JetBrains Mono come from the installed `@fontsource` packages via
Astro's Fonts API (`fonts` in `astro.config.ts`, `<Font>` tags in BaseLayout, which
preload the latin subset). Use `var(--font-sans)` / `var(--font-mono)`, not font names.
`src/lib/fonts/fontsourceLocal.ts` is a small provider that keeps each subset's
unicode-range. The `Rubik Fallback` faces at the top of `global.scss` are hand-tuned
per weight to minimise layout shift when the font swaps in — re-measure if the weights
the site uses change.

### Styling

SCSS with CSS custom properties for the color palette: cool graphite surfaces and a single coral accent (`--color-c`, hover `--color-h`, text on accent `--color-on-accent`). Keep the accent for links, the one primary button and active states. The one exception is the featured Quelvo card above the project grid (`src/components/QuelvoCard.astro`), which uses Quelvo's own green and red. Components use scoped `<style>` blocks. Formatting uses **tabs** (not spaces), single quotes, print width 90 — enforced by Prettier.

### Deployed environments

| Environment | URL                                                             |
| ----------- | --------------------------------------------------------------- |
| Production  | https://cadamsmith.dev (alias for https://cadamsmith.pages.dev) |

Production deploys happen per release, not per merge: merging to `main` triggers
`post-merge-bump.yml` (CalVer bump in `package.json`) → `release.yml` (GitHub release) →
`deploy.yml` (`wrangler pages deploy`). The Pages Git integration only builds PR
previews (`<branch>.cadamsmith.pages.dev`), which is the place to check
Cloudflare-specific behaviour such as `_headers`. `main` is protected by a ruleset
(squash-merge PRs, required CI and Cloudflare Pages checks).

### Cloudflare specifics

Commit SHA and branch are available via `CF_PAGES_COMMIT_SHA` and `CF_PAGES_BRANCH` environment variables at build time. App version is read from `package.json`.

`public/_headers` sets `Cache-Control: public, max-age=31536000, immutable` on
content-hashed `/_astro/*` files. Unknown paths serve `404.html` with a 404 status
(there's no SPA fallback).

Security headers (#232): `public/_headers` sets `nosniff`, `Referrer-Policy`,
`Permissions-Policy`, HSTS and `X-Frame-Options: DENY` on `/*`. The
`Content-Security-Policy-Report-Only` header is generated at build time by the `csp()`
integration (`src/lib/cspIntegration.ts`, policy in `src/lib/csp.ts`). It hashes every
inline `<script>` and `<style>` across all pages into one site-wide policy, because with
View Transitions the first page's policy covers every page swapped in after it. The build
fails if the header line goes over Cloudflare's 2,000-character limit. Astro's
`<script>`s are kept external (`vite.build.assetsInlineLimit`): an inline module script
makes the router insert a `data:` script the policy doesn't allow. A new third party
needs its hosts added in `src/lib/csp.ts`. Check the console for `[Report Only]`
violations on a PR preview (`astro preview` doesn't serve `_headers`).
