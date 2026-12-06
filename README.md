# A blog for an on-device LLM engineer

A fast, minimal, blog-first personal site built with [Astro](https://astro.build). It holds four kinds of thing:

- **Posts**: technical breakdowns, opinions and short notes
- **Benchmark reports**: generated from a JSON file, with a chart, a sortable table and the raw data to download
- **Project pages**: a landing page per project (Llama Bro is included)
- **About** and **Work with me** pages aimed at people who might hire you

It also comes with a **media house**: a set of Claude Code agents that read the [Llama Bro](https://github.com/whyisitworking/llama-bro) repo, find things worth writing about, write and fact-check the posts, make a short video for each, and send them out. Run `/media-house` in Claude Code, or put it on a schedule. [How it works and how to set it up](media-house/README.md).

The look follows the Llama Bro demo app: its palette, its type, and its glass.

Once it is set up, it runs itself. You only touch it when you want to.

## Set it up (about five minutes)

1. **Copy the repo.** Press **Use this template → Create a new repository** at the top of this page. Any name works.
2. **Make it yours.** Open [`src/site.config.ts`](src/site.config.ts) and edit your name, tagline, links and the work shown on the hire page. It is the only file you need to change, and you can do it in the GitHub web editor.
3. **Switch on hosting.** In your new repo go to **Settings → Pages** and set **Source** to **GitHub Actions**.

The site builds and goes live at `https://<you>.github.io/<repo>/` within a couple of minutes. To use your own domain, add it under **Settings → Pages → Custom domain**. The site picks up the new address on its next build, with nothing to edit.

<details>
<summary>Prefer Vercel, Netlify or Cloudflare Pages?</summary>

Import the repo there and accept the defaults (build command `npm run build`, output folder `dist`). The site reads its address from the host, so there is nothing to configure. You can then delete `.github/workflows/deploy.yml`.

</details>

## Let it write itself

Open the repo in [Claude Code](https://code.claude.com/docs) and type `/media-house`. One run mines ideas, writes the posts that are due, checks every number in them against the Llama Bro repo, makes their videos, publishes, and sends the posts that have gone live to your social channels. To have it run without you, see [Make it run by itself](media-house/README.md#make-it-run-by-itself).

To ask for a post, add a line to [`media-house/inbox.md`](media-house/inbox.md). To read posts before they go public, set `publish.mode` to `review` in [`media-house/config.json`](media-house/config.json).

## Publishing by hand

Everything is a file. Add or edit one, commit to `main`, and the site rebuilds. You can do all of this from the GitHub website.

### A post

Add a Markdown file to `src/content/posts/`:

```md
---
title: Why mmap matters on a phone
description: One or two sentences for listings and link previews.
pubDate: 2027-01-15
type: breakdown        # breakdown, opinion or note
tags: [memory, llama.cpp]
---

Your post.
```

- The file name becomes the address: `why-mmap-matters.md` is published at `/blog/why-mmap-matters/`.
- A `pubDate` in the future **schedules** the post. It goes live by itself on that day.
- `draft: true` keeps it off the site until you remove the line.

### An illustration in a post

A post can explain an idea with a hand-drawn picture, and can have several. Describe the picture in a `sketch` block and the site draws it when it is built:

``````md
```sketch
kind: bars
alt: Android's API reported 3,377 MiB free when the kernel reported 8,239 MiB.
unit: MiB
bars:
  - { label: What Android's API reported, value: 3377 }
  - { label: What the kernel reported, value: 8239, tone: warm }
```
``````

There are four kinds: `equation` (ideas joined by + and =, with circles, boxes and overlapping circles), `flow` (steps in order), `bars` (amounts, to scale) and `stack` (a whole and its parts). [media-house/illustrations.md](media-house/illustrations.md) has the format for each. `npm run sketch -- src/content/posts/<file>.md` checks a post's pictures and draws them to `.cache/sketches/` so you can look before publishing.

### A benchmark report

Add a JSON file to `src/content/benchmarks/`. The report page, chart, headline figures, table and download link are all generated from it. Copy [the existing report](src/content/benchmarks/six-models-npu-gpu-cpu-oneplus-13.json) as a starting point.

Only `genTps` (generation speed) is required for each result. Add any of `promptTps`, `ttftMs`, `loadTimeS`, `peakRamMB` and `sustainedGenTps`, and the matching columns and figures appear.

To add written analysis, create a Markdown file **with the same name** in `src/content/benchmark-notes/`. It is optional: a report with no notes still publishes.

If a file has a mistake (a missing field, a result pointing at a device that is not listed), the build stops and the live site stays as it was. Nothing half-broken is ever published.

### A project page

Add a Markdown file to `src/content/projects/`. See [`llama-bro.md`](src/content/projects/llama-bro.md). Posts and reports that carry the project's `tag` are listed on its page automatically.

### From the command line

If you work locally, these create a file with the right fields filled in:

```bash
npm run new -- post "Why mmap matters on a phone" --type breakdown
```

```bash
npm run new -- benchmark "Small models on mid-range phones"
```

```bash
npm run new -- project "My Next Project"
```

## What runs by itself

| What | How |
| --- | --- |
| Deploys | Every commit to `main` is built and published. |
| Scheduled posts | The site rebuilds once a day, so future-dated posts appear on their date. |
| Social preview images | A card is drawn for every post, report and project from its title. |
| RSS, sitemap, `robots.txt` | Generated on every build. |
| Dependency updates | Dependabot opens one pull request a week. If the site still builds, it is merged and deployed. Major version updates wait for you. |
| Safety net | Posts and benchmark files are validated on every build. A broken one fails the build and leaves the live site untouched. |
| Light and dark themes | Follows the reader's system setting, with a toggle. |
| Ideas, posts, videos, social | The media house, when you run or schedule it. See [media-house/README.md](media-house/README.md). |

One thing to know: GitHub pauses scheduled workflows in a repository with no activity for 60 days. The weekly dependency updates count as activity, so this should not come up. If it ever does, GitHub emails you a link that turns it back on.

## Working on it locally

Needs Node 22.23.4 or newer.

```bash
npm install
```

```bash
npm run dev
```

`npm run dev` shows drafts and future-dated posts, so you can read them before they go live. `npm run build` produces the site in `dist/`, and `npm run check` type-checks the project.

## Where things are

```text
src/
  site.config.ts        your name, links, hire page, navigation
  content/
    posts/              blog posts (Markdown or MDX)
    benchmarks/         one JSON file per benchmark report
    benchmark-notes/    optional written analysis for a report
    projects/           one Markdown file per project
  pages/                the routes
  components/           header, footer, lists, benchmark chart and table
  styles/global.css     colours, type, spacing and the glass
  lib/glass.ts          the glass's lens, ported from the demo app's shader
  lib/sketch/           draws the hand-drawn illustrations in posts
media-house/            the agents' voice guide, backlog, config and output
.claude/                the agents and the /media-house command
scripts/media-house/    the source feed, backlog, facts check and sender
```

To change the colours, edit the variables at the top of `src/styles/global.css`. To add a new kind of post, add it to `postTypes` in `src/site.config.ts` and it gets its own listing page.

## About the starter content

The posts and the benchmark report are there so the site is not empty on day one. The report uses figures published in the Llama Bro repository's `BENCHMARKS.md`. Posts that list `sources` in their front matter were written by the media house and passed its facts check; the three older ones were written by hand before it existed and were not. Read them, then edit, replace or delete them. They are ordinary files in `src/content/`.
