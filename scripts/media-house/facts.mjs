#!/usr/bin/env node
// The grounding gate. A post written by the media house may only state a number that is in
// the sources it cites, so nothing measured is ever made up.
//
//   npm run mh:facts -- src/content/posts/<slug>.md [more.md ...]
//
// A post's front matter carries:
//   sources:  ["docs/research/findings.md#f75", "BENCHMARKS.md"]   paths in the source repo
//   derived:  [{ value: "36", from: "1701 / 47.4" }]               arithmetic on sourced numbers
//   asides:   ["100"]                                              numbers that claim nothing
//
// It fails when a source or its anchor does not exist, when a number in the prose is in none
// of the cited sources, when a derived value does not follow from its sum, or when the prose
// names a finding or decision (F12, D7) that the source repo does not have.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { config, fail, frontMatter, sourceDir } from './lib.mjs';

const files = process.argv.slice(2);
if (!files.length) fail('Usage: npm run mh:facts -- <post.md> [more.md ...]');
if (!existsSync(join(sourceDir, '.git'))) fail('No local copy of the source yet. Run: npm run mh:source -- sync');

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const plain = (n) => n.replace(/,/g, '').replace(/\.$/, '');
/** Prose only: no code, links' addresses, HTML or front matter. */
const prose = (body) =>
	body
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/`[^`\n]*`/g, ' ')
		.replace(/\]\([^)]*\)/g, ']')
		.replace(/<[^>]+>/g, ' ')
		.replace(/https?:\/\/\S+/g, ' ');

/** The text under an anchor: from its heading (or its <a id>) to the next heading of the same depth or higher. */
function section(text, anchor) {
	const lines = text.split('\n');
	const slug = (s) =>
		s
			.toLowerCase()
			.replace(/[^\w\s-]/g, '')
			.trim()
			.replace(/\s+/g, '-');
	let start = lines.findIndex((l) => new RegExp(`id=["']${anchor}["']`, 'i').test(l));
	if (start < 0) start = lines.findIndex((l) => /^#{1,6}\s/.test(l) && slug(l.replace(/^#+\s*/, '')) === anchor.toLowerCase());
	if (start < 0) return null;
	let at = start;
	while (at < lines.length && !/^#{1,6}\s/.test(lines[at])) at++;
	const depth = (/^(#+)/.exec(lines[at] ?? '') ?? ['', '######'])[1].length;
	let end = at + 1;
	while (end < lines.length && !(/^(#{1,6})\s/.test(lines[end]) && /^(#+)/.exec(lines[end])[1].length <= depth)) end++;
	return lines.slice(start, end).join('\n');
}

const knownIds = new Set(
	config().source.feeds.flatMap((feed) => {
		const file = join(sourceDir, feed.file);
		return existsSync(file) ? [...readFileSync(file, 'utf8').matchAll(new RegExp(feed.pattern, 'gm'))].map((m) => m[1]) : [];
	}),
);

let failed = false;
for (const file of files) {
	const problems = [];
	const whole = readFileSync(resolve(file), 'utf8');
	const { data, body } = frontMatter(whole);
	// line numbers are the file's, so they can be found in an editor
	const offset = whole.split('\n').length - body.split('\n').length;
	const sources = data.sources ?? [];
	if (!sources.length) problems.push('no `sources` in the front matter: a generated post must cite where its facts come from');

	let evidence = '';
	for (const ref of sources) {
		const [path, anchor] = String(ref).split('#');
		const full = join(sourceDir, path);
		if (!existsSync(full)) {
			problems.push(`source not found in the repo: ${path}`);
			continue;
		}
		const text = readFileSync(full, 'utf8');
		const part = anchor ? section(text, anchor) : text;
		if (part === null) problems.push(`no anchor #${anchor} in ${path}`);
		else evidence += `\n${part}`;
	}
	const inEvidence = new Set((evidence.match(NUMBER) ?? []).map(plain));
	const supported = new Set(inEvidence);

	for (const entry of data.derived ?? []) {
		const value = plain(String(entry.value));
		const sum = String(entry.from ?? '');
		if (!/^[\d\s.,+\-*/()]+$/.test(sum)) {
			problems.push(`derived ${value}: "${sum}" is not plain arithmetic`);
			continue;
		}
		// the numbers in the sum must be sourced; 100 and 1000 only turn a ratio into a percentage or a unit
		const free = (n) => (/^\d+$/.test(n) && Number(n) <= 12) || n === '100' || n === '1000';
		const missing = (sum.match(NUMBER) ?? []).map(plain).filter((n) => !inEvidence.has(n) && !free(n));
		if (missing.length) {
			problems.push(`derived ${value}: ${missing.join(', ')} in "${sum}" is not in the cited sources`);
			continue;
		}
		const result = Function(`"use strict"; return (${sum.replace(/,/g, '')});`)();
		const places = (value.split('.')[1] ?? '').length;
		// rounded for reading: to the value's own decimal places, or to two significant figures when it has none
		const exact = 0.5 / 10 ** places;
		const twoFigures = places === 0 && Math.abs(result) >= 100 ? 0.5 * 10 ** (Math.floor(Math.log10(Math.abs(result))) - 1) : 0;
		if (Math.abs(result - Number(value)) > Math.max(exact, twoFigures) + 1e-9) {
			problems.push(`derived ${value}: "${sum}" comes to ${Number(result.toFixed(4))}`);
		} else supported.add(value);
	}
	for (const aside of data.asides ?? []) supported.add(plain(String(aside)));

	const text = prose(body);
	const lines = text.split('\n');
	lines.forEach((line, index) => {
		for (const match of line.matchAll(NUMBER)) {
			const n = plain(match[0]);
			// small whole numbers are counting words ("3 chips"), not measurements
			if (/^\d+$/.test(n) && Number(n) <= 12) continue;
			if (!supported.has(n)) problems.push(`line ${index + 1 + offset}: ${match[0]} is in none of the cited sources — "${line.trim().slice(0, 90)}"`);
		}
		for (const match of line.matchAll(/\b([FD]\d{1,4})\b/g)) {
			if (!knownIds.has(match[1])) problems.push(`line ${index + 1 + offset}: ${match[1]} is not a finding or decision in the source repo`);
		}
	});

	if (problems.length) {
		failed = true;
		console.error(`\n✗ ${file}`);
		for (const p of [...new Set(problems)]) console.error(`  - ${p}`);
	} else {
		console.log(`✓ ${file}: every number is in its ${sources.length} cited source${sources.length === 1 ? '' : 's'}`);
	}
}
process.exit(failed ? 1 : 0);
