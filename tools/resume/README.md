# resume generator

A small [Gleam](https://gleam.run) CLI that generates `resume.pdf` from the
site's own content — the Astro content collections in `src/content/` plus
`profile.yaml` — so the resume stays in sync with the rest of the site.

It parses the markdown frontmatter, shapes the data (sorts, groups skills,
formats date ranges, computes years of experience), writes `build/data.json`,
and renders it through a [Typst](https://typst.app) template.

This is a **local, on-demand tool**: it isn't part of `npm run build`, and CI
doesn't render the PDF (the template's font, Seravek, is macOS-only). CI does
check that the committed PDF is current; see [Staying in sync](#staying-in-sync).

## Prerequisites

- **Gleam** + **Erlang/OTP** — `brew install gleam`
- **Typst** — `brew install typst`

## Usage

Run from this directory:

```sh
gleam run -- generate
```

or, from the repo root:

```sh
npm run resume
```

Output is written directly to `public/resume.pdf` — the served asset — so the
site picks up the new resume as soon as you regenerate. Review the diff before
committing. (The intermediate `build/data.json` remains git-ignored.)

## Staying in sync

`generate` also writes `resume.lock`, which holds two hashes: the rendered data
(`build/data.json`) plus the template, and the PDF itself. Commit it with
`public/resume.pdf`.

`gleam run -- check` (`npm run resume:check`) rebuilds the data without Typst
and compares against the lock. It fails if content, `profile.yaml` or the
template changed without regenerating, or if the PDF doesn't match the lock.
CI runs it as the required `ci_resume` check. The template sets
`date: none` so the same inputs always produce the same PDF bytes.

The template also asserts the resume is exactly one page. If content spills
onto a second page, `generate` fails without writing the lock, so the
overflow can't be committed past the check either.

## Where the data comes from

| Resume section        | Source                                            |
| --------------------- | ------------------------------------------------- |
| Name / headline / contact / summary | `profile.yaml`                      |
| Experience, Education | `../../src/content/timeline/*.yaml` (`bullets:` field) |
| Skills                | `../../src/content/skills/*.yaml`                   |
| Projects              | `../../src/content/projects/*.yaml`                 |

Contact links in `profile.yaml` intentionally duplicate
`src/config/siteResources.ts`; the display name lives in the site's
`.astro`/`.svelte` files and is mirrored here.

## Layout

Edit `templates/resume.typ` to change the visual design. It reads only
`build/data.json`, so layout and data stay decoupled.

## Structure

- `src/resume.gleam` — CLI entry point / orchestration
- `src/resume/content.gleam` — read + parse the content collections
- `src/resume/model.gleam` — types, data shaping, JSON encoding
- `templates/resume.typ` — Typst layout
- `profile.yaml` — resume header/profile data
