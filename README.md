# A blog for an on-device LLM engineer

A fast, minimal, blog-first personal site built with [Astro](https://astro.build). It holds four kinds of thing:

- **Posts**: technical breakdowns, opinions and short notes
- **Benchmark reports**: generated from a JSON file, with a chart, a sortable table and the raw data to download
- **App pages**: a landing page per project (Llama Bro is included)
- **About** and **Work with me** pages aimed at people who might hire you

Once it is set up, it runs itself. You only touch it to publish something.

## Set it up (about five minutes)

1. **Copy the repo.** Press **Use this template → Create a new repository** at the top of this page. Any name works.
2. **Make it yours.** Open [`src/site.config.ts`](src/site.config.ts) and edit your name, tagline, links and services. It is the only file you need to change, and you can do it in the GitHub web editor.
3. **Switch on hosting.** In your new repo go to **Settings → Pages** and set **Source** to **GitHub Actions**.

The site builds and goes live at `https://<you>.github.io/<repo>/` within a couple of minutes. To use your own domain, add it under **Settings → Pages → Custom domain**. The site picks up the new address on its next build, with nothing to edit.

<details>
<summary>Prefer Vercel, Netlify or Cloudflare Pages?</summary>

Import the repo there and accept the defaults (build command `npm run build`, output folder `dist`). The site reads its address from the host, so there is nothing to configure. You can then delete `.github/workflows/deploy.yml`.

</details>

## Publishing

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

### A benchmark report

Add a JSON file to `src/content/benchmarks/`. The report page, chart, headline figures, table and download link are all generated from it. Copy [the existing report](src/content/benchmarks/six-models-npu-gpu-cpu-oneplus-13.json) as a starting point.

Only `genTps` (generation speed) is required for each result. Add any of `promptTps`, `ttftMs`, `loadTimeS`, `peakRamMB` and `sustainedGenTps`, and the matching columns and figures appear.

To add written analysis, create a Markdown file **with the same name** in `src/content/benchmark-notes/`. It is optional: a report with no notes still publishes.

If a file has a mistake (a missing field, a result pointing at a device that is not listed), the build stops and the live site stays as it was. Nothing half-broken is ever published.

### An app page

Add a Markdown file to `src/content/apps/`. See [`llama-bro.md`](src/content/apps/llama-bro.md). Posts and reports that carry the app's `tag` are listed on its page automatically.

### From the command line

If you work locally, these create a file with the right fields filled in:

```bash
npm run new -- post "Why mmap matters on a phone" --type breakdown
```

```bash
npm run new -- benchmark "Small models on mid-range phones"
```

```bash
npm run new -- app "My Next App"
```

## What runs by itself

| What | How |
| --- | --- |
| Deploys | Every commit to `main` is built and published. |
| Scheduled posts | The site rebuilds once a day, so future-dated posts appear on their date. |
| Social preview images | A card is drawn for every post, report and app from its title. |
| RSS, sitemap, `robots.txt` | Generated on every build. |
| Dependency updates | Dependabot opens one pull request a week. If the site still builds, it is merged and deployed. Major version updates wait for you. |
| Safety net | Posts and benchmark files are validated on every build. A broken one fails the build and leaves the live site untouched. |
| Light and dark themes | Follows the reader's system setting, with a toggle. |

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
  site.config.ts        your name, links, services, navigation
  content/
    posts/              blog posts (Markdown or MDX)
    benchmarks/         one JSON file per benchmark report
    benchmark-notes/    optional written analysis for a report
    apps/               one Markdown file per app
  pages/                the routes
  components/           header, footer, lists, benchmark chart and table
  styles/global.css     colours, type and spacing
```

To change the colours, edit the variables at the top of `src/styles/global.css`. To add a new kind of post, add it to `postTypes` in `src/site.config.ts` and it gets its own listing page.

## About the starter content

The three posts and the benchmark report are there so the site is not empty on day one. The report uses figures published in the Llama Bro repository's `BENCHMARKS.md`. Read them, then edit, replace or delete them. They are ordinary files in `src/content/`.
