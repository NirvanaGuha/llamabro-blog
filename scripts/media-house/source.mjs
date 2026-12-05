#!/usr/bin/env node
// The project the blog is about, kept as a local copy the agents read.
//
//   npm run mh:source -- sync              clone or update .cache/source
//   npm run mh:source -- feed [--limit n]  what is new since the last time ideas were mined
//   npm run mh:source -- mark              record everything in the feed as seen
//   npm run mh:source -- show <F75|path#anchor>   print one entry or section in full
//   npm run mh:source -- check <path#anchor> ...  confirm each source and anchor exists
//   npm run mh:source -- link <path#anchor>  a permanent GitHub link to a source
//
// Anchors: findings and decisions are #f<n> and #d<n>. Any other heading is its text in lower case with
// punctuation dropped and spaces as hyphens: "## Under the hood" is #under-the-hood.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { config, fail, git, ledger, ledgerFile, section, sourceDir, writeJson } from './lib.mjs';

const [command, ...args] = process.argv.slice(2);
const { source } = config();

function sync() {
	if (existsSync(join(sourceDir, '.git'))) {
		git(['fetch', '--depth', '400', 'origin', source.branch], sourceDir);
		git(['reset', '--hard', `origin/${source.branch}`], sourceDir);
	} else {
		git(['clone', '--depth', '400', '--branch', source.branch, source.repo, sourceDir]);
	}
	return head();
}

const head = () => ({
	commit: git(['rev-parse', 'HEAD'], sourceDir),
	date: git(['log', '-1', '--format=%cs'], sourceDir),
});

const needSource = () => existsSync(join(sourceDir, '.git')) || fail('No local copy of the source yet. Run: npm run mh:source -- sync');

/** Every entry a feed's pattern finds in its file: an ID and a title. */
function entries(feed) {
	const file = join(sourceDir, feed.file);
	if (!existsSync(file)) return [];
	const pattern = new RegExp(feed.pattern, 'gm');
	return [...readFileSync(file, 'utf8').matchAll(pattern)].map((m) => ({ id: m[1], title: (m[2] ?? '').trim() }));
}

function feed() {
	needSource();
	const state = ledger();
	const limit = Number(args[args.indexOf('--limit') + 1]) || 400;
	const out = { head: head(), firstRun: !state.cursor, commits: [], new: {} };
	if (state.cursor) {
		try {
			out.commits = git(['log', '--format=%h %cs %s', `${state.cursor}..HEAD`], sourceDir).split('\n').filter(Boolean).slice(0, 120);
		} catch {
			out.commits = ['(the last mined commit is no longer in the local history; treat everything as possibly new)'];
		}
	}
	for (const item of source.feeds) {
		const seen = new Set(state.seen[item.name] ?? []);
		const fresh = entries(item).filter((e) => !seen.has(e.id));
		out.new[item.name] = {
			file: item.file,
			count: fresh.length,
			entries: fresh.slice(-limit).map((e) => `${e.id} ${e.title.slice(0, 140)}`.trim()),
		};
	}
	return out;
}

function mark() {
	needSource();
	const state = ledger();
	state.cursor = head().commit;
	for (const item of source.feeds) state.seen[item.name] = entries(item).map((e) => e.id);
	writeJson(ledgerFile, state);
	return { cursor: state.cursor, seen: Object.fromEntries(Object.entries(state.seen).map(([k, v]) => [k, v.length])) };
}

function link() {
	needSource();
	const [ref] = args;
	if (!ref) fail('Usage: npm run mh:source -- link <path#anchor>');
	if (read(ref) === null) fail(`Not in the source: ${ref}`);
	const [path, anchor] = ref.split('#');
	return `${source.repo.replace(/\.git$/, '')}/blob/${head().commit}/${path}${anchor ? `#${anchor}` : ''}`;
}

/** A source's text: the whole file, or the part under its anchor. Null if either is missing. */
function read(ref) {
	const [path, anchor] = ref.split('#');
	const file = join(sourceDir, path);
	if (!existsSync(file)) return null;
	const text = readFileSync(file, 'utf8');
	return anchor ? section(text, anchor) : text;
}

/** An ID such as F75 is short for its feed's file and anchor. */
function expand(ref) {
	if (ref.includes('/') || ref.includes('.')) return ref;
	const feedOf = source.feeds.find((f) => entries(f).some((e) => e.id === ref));
	return feedOf ? `${feedOf.file}#${ref.toLowerCase()}` : ref;
}

function show() {
	needSource();
	if (!args[0]) fail('Usage: npm run mh:source -- show <F75|path#anchor>');
	const ref = expand(args[0]);
	const text = read(ref);
	if (text === null) fail(`Not in the source: ${ref}`);
	return `# ${ref}\n\n${text}`;
}

function check() {
	needSource();
	if (!args.length) fail('Usage: npm run mh:source -- check <path#anchor> [more ...]');
	const missing = args.map(expand).filter((ref) => read(ref) === null);
	if (missing.length) fail(`Not in the source:\n${missing.map((m) => `  ${m}`).join('\n')}`);
	return `All ${args.length} found.`;
}

const commands = { sync, feed, mark, link, show, check };
if (!commands[command]) fail('Usage: npm run mh:source -- <sync|feed|mark|link|show|check>');
const result = commands[command]();
console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
