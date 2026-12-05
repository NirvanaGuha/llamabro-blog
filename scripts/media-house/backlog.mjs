#!/usr/bin/env node
// The idea backlog: media-house/backlog.json. The agents change it only through this script,
// so an item can't lose a field or take a status that doesn't exist.
//
//   npm run mh:backlog -- list [--status idea]
//   npm run mh:backlog -- show <id>                one item in full: angle, sources, status
//   npm run mh:backlog -- add < idea.json          one idea, or an array of them
//   npm run mh:backlog -- next <write|video|distribute>
//   npm run mh:backlog -- set <id> key=value [key=value ...]
//   npm run mh:backlog -- plan                     what this run should do, from the cadence
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { backlog, backlogFile, config, fail, frontMatter, postsDir, today, writeJson } from './lib.mjs';

const STATUSES = ['idea', 'drafted', 'approved', 'rejected'];
const FORMATS = ['breakdown', 'opinion', 'note', 'benchmark'];
const [command, ...args] = process.argv.slice(2);
const state = backlog();
const save = () => writeJson(backlogFile, state);
const slugify = (text) =>
	text
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 80);

function add() {
	const input = JSON.parse(readFileSync(0, 'utf8'));
	const added = [];
	const skipped = [];
	for (const idea of Array.isArray(input) ? input : [input]) {
		const problems = [];
		if (!idea.title) problems.push('title');
		if (!idea.angle) problems.push('angle');
		if (!FORMATS.includes(idea.format)) problems.push(`format (one of ${FORMATS.join(', ')})`);
		if (!Array.isArray(idea.sources) || idea.sources.length === 0) problems.push('sources (at least one path#anchor in the source repo)');
		if (typeof idea.score !== 'number' || idea.score < 0 || idea.score > 10) problems.push('score (0 to 10)');
		const slug = slugify(idea.slug ?? idea.title);
		if (problems.length) {
			skipped.push({ title: idea.title ?? '(untitled)', why: `missing or wrong: ${problems.join('; ')}` });
		} else if (state.items.some((item) => item.slug === slug)) {
			skipped.push({ title: idea.title, why: 'already in the backlog' });
		} else {
			const last = Math.max(0, ...state.items.map((i) => Number(i.id.slice(1)) || 0));
			const id = `i${String(last + 1).padStart(3, '0')}`;
			state.items.push({
				id,
				slug,
				title: idea.title,
				angle: idea.angle,
				format: idea.format,
				audience: idea.audience ?? '',
				thread: idea.thread ?? '',
				sources: idea.sources,
				score: idea.score,
				status: 'idea',
				hold: false,
				added: today(),
				from: idea.from ?? 'miner',
			});
			added.push(id);
		}
	}
	save();
	return { added, skipped };
}

function set() {
	const [id, ...pairs] = args;
	const item = state.items.find((i) => i.id === id || i.slug === id);
	if (!item) fail(`No backlog item ${id}`);
	for (const pair of pairs) {
		const at = pair.indexOf('=');
		if (at < 1) fail(`Expected key=value, got ${pair}`);
		const key = pair.slice(0, at);
		let value = pair.slice(at + 1);
		if (key === 'status' && !STATUSES.includes(value)) fail(`status is one of ${STATUSES.join(', ')}`);
		if (value === 'true' || value === 'false') value = value === 'true';
		else if (key === 'score') value = Number(value);
		item[key] = value;
	}
	save();
	return item;
}

/** A post's publish date, read from its file: a drafted item is live once that date has come. */
function pubDate(item) {
	const file = join(postsDir, `${item.slug}.md`);
	if (item.format === 'benchmark' || !existsSync(file)) return item.pubDate ?? null;
	const date = frontMatter(readFileSync(file, 'utf8')).data.pubDate;
	return date ? new Date(date).toISOString().slice(0, 10) : null;
}
const isLive = (item) => item.status === 'approved' && (pubDate(item) ?? '9999') <= today();

function next() {
	const [stage] = args;
	const open = state.items.filter((i) => !i.hold);
	const pick = {
		write: () => open.filter((i) => i.status === 'idea').sort((a, b) => b.score - a.score)[0],
		review: () => open.find((i) => i.status === 'drafted'),
		video: () => open.find((i) => i.status === 'approved' && !i.video),
		distribute: () => open.find((i) => isLive(i) && !i.distributed),
	}[stage];
	if (!pick) fail('Usage: npm run mh:backlog -- next <write|review|video|distribute>');
	return pick() ?? null;
}

/** The next free publish day on or after `from`, given the days already taken. */
function nextSlot(days, taken, from) {
	const names = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
	const date = new Date(`${from}T00:00:00Z`);
	for (let i = 0; i < 60; i++) {
		const iso = date.toISOString().slice(0, 10);
		if (days.includes(names[date.getUTCDay()]) && !taken.has(iso)) return iso;
		date.setUTCDate(date.getUTCDate() + 1);
	}
	return from;
}

function plan() {
	const { cadence, video } = config();
	const open = state.items.filter((i) => !i.hold);
	const scheduled = open.filter((i) => ['drafted', 'approved'].includes(i.status)).map(pubDate).filter(Boolean);
	const ahead = scheduled.filter((d) => d > today()).length;
	const ideas = open.filter((i) => i.status === 'idea').length;
	return {
		today: today(),
		ideas,
		mine: ideas < cadence.backlogTarget,
		// keep this many posts written ahead of their publish dates
		write: Math.max(0, cadence.postsAhead - ahead),
		nextPubDate: nextSlot(cadence.publishDays, new Set(scheduled), today()),
		review: open.filter((i) => i.status === 'drafted').map((i) => i.id),
		video: video.enabled ? open.filter((i) => i.status === 'approved' && !i.video).map((i) => i.id) : [],
		distribute: open.filter((i) => isLive(i) && !i.distributed).map((i) => i.id),
		held: state.items.filter((i) => i.hold).map((i) => i.id),
	};
}

const list = () => {
	const status = args[args.indexOf('--status') + 1];
	return state.items
		.filter((i) => !args.includes('--status') || i.status === status)
		.map(({ id, slug, title, format, score, status: s, hold }) => ({ id, slug, title, format, score, status: s, hold }));
};

const show = () => state.items.find((i) => i.id === args[0] || i.slug === args[0]) ?? fail(`No backlog item ${args[0]}`);

const commands = { add, set, next, plan, list, show };
if (!commands[command]) fail('Usage: npm run mh:backlog -- <list|show|add|next|set|plan>');
console.log(JSON.stringify(commands[command](), null, 2));
