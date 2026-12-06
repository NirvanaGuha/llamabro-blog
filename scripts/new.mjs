#!/usr/bin/env node
// Starts a new piece of content with the right front matter.
//
//   npm run new -- post "Why mmap matters" --type breakdown
//   npm run new -- benchmark "Small models on mid-range phones"
//   npm run new -- project "My Next Project"
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [kind, title, ...rest] = process.argv.slice(2);
const flag = (name, fallback) => {
	const i = rest.indexOf(`--${name}`);
	return i >= 0 && rest[i + 1] ? rest[i + 1] : fallback;
};

if (!['post', 'benchmark', 'project'].includes(kind) || !title) {
	console.error('Usage: npm run new -- <post|benchmark|project> "Title" [--type breakdown|opinion|note] [--date YYYY-MM-DD]');
	process.exit(1);
}

const slug = title
	.toLowerCase()
	.replace(/[^a-z0-9]+/g, '-')
	.replace(/^-|-$/g, '');
const date = flag('date', new Date().toISOString().slice(0, 10));
const quoted = JSON.stringify(title);

const files = {
	post: {
		path: `src/content/posts/${slug}.md`,
		body: `---
title: ${quoted}
description: One or two sentences. Shown in listings, search results and link previews.
pubDate: ${date}
type: ${flag('type', 'note')}
tags: []
draft: true
---

Write here. Remove \`draft: true\` (or set it to false) when it is ready.
A pubDate in the future publishes itself on that day.
`,
	},
	benchmark: {
		path: `src/content/benchmarks/${slug}.json`,
		body:
			JSON.stringify(
				{
					title,
					description: 'One or two sentences on what was measured and why.',
					pubDate: date,
					tags: ['benchmarking'],
					draft: true,
					harness: {
						app: 'Llama Bro SDK',
						appVersion: '',
						runtime: 'llama.cpp',
						runtimeCommit: '',
						contextSize: 4096,
						promptTokens: 512,
						generatedTokens: 256,
						runsPerConfig: 5,
						notes: '',
					},
					devices: [{ id: 'device-1', name: 'Device name', soc: '', ramGB: 8, os: '' }],
					models: [{ id: 'model-1', name: 'Model name', params: '', quant: 'Q4_K_M', sizeGB: 0 }],
					results: [
						{
							device: 'device-1',
							model: 'model-1',
							backend: 'cpu',
							threads: 4,
							genTps: 0,
							sustainedGenTps: 0,
							promptTps: 0,
							ttftMs: 0,
							loadTimeS: 0,
							peakRamMB: 0,
						},
					],
				},
				null,
				2,
			) + '\n',
	},
	project: {
		path: `src/content/projects/${slug}.md`,
		body: `---
name: ${quoted}
tagline: What it does, in one line.
description: One or two sentences for search results and link previews.
status: In development
platforms: []
builtOn: []
order: 10
tag: ${quoted}
links: []
features:
  - title: First feature
    body: What it does for the person using it.
---

## Why I am building it

Write here.
`,
	},
};

const { path, body } = files[kind];
const target = join(process.cwd(), path);
if (existsSync(target)) {
	console.error(`${path} already exists.`);
	process.exit(1);
}
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, body);
console.log(`Created ${path}`);
