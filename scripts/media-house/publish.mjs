#!/usr/bin/env node
// Sends a published post's social versions out, and lists what is left for a person.
//
//   npm run mh:publish -- <slug> [--dry-run] [--only bluesky,devto]
//   npm run mh:publish -- record <slug> <channel> <url>     a post made another way (a connector, by hand)
//
// The distributor agent writes one file per channel in media-house/social/<slug>/. This script
// posts the ones it has credentials for, each at most once, and writes media-house/outbox.md
// with a ready link for every channel that is left.
//
// Credentials come from the environment (a .env file here, or repository secrets in CI):
//   BLUESKY_HANDLE, BLUESKY_APP_PASSWORD     an app password from Bluesky's settings
//   MASTODON_URL, MASTODON_TOKEN             a token with write:statuses
//   DEVTO_API_KEY                            from dev.to's settings
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { backlog, config, fail, frontMatter, house, ledger, ledgerFile, postsDir, siteUrl, today, writeJson } from './lib.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const state = ledger();

// a .env file in the project, if there is one
const envFile = join(house, '..', '.env');
if (existsSync(envFile)) {
	for (const line of readFileSync(envFile, 'utf8').split('\n')) {
		const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
		if (match && !(match[1] in process.env)) process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
	}
}

if (args[0] === 'record') {
	const [, slug, channel, url] = args;
	if (!slug || !channel || !url) fail('Usage: npm run mh:publish -- record <slug> <channel> <url>');
	(state.posted[slug] ??= {})[channel] = { url, date: today() };
	writeJson(ledgerFile, state);
	console.log(JSON.stringify({ recorded: { slug, channel, url } }));
	process.exit(0);
}

const slug = args.find((a) => !a.startsWith('--') && a !== (only ?? []).join(','));
if (!slug) fail('Usage: npm run mh:publish -- <slug> [--dry-run] [--only channel,channel]');

const item = backlog().items.find((i) => i.slug === slug);
const postFile = join(postsDir, `${slug}.md`);
const isReport = item?.format === 'benchmark';
const base = siteUrl();
if (!base) fail('The site address is unknown. Set site.url in media-house/config.json.');
const url = `${base}/${isReport ? 'benchmarks' : 'blog'}/${slug}/`;

let title = item?.title ?? slug;
let description = '';
let tags = [];
let article = '';
if (existsSync(postFile)) {
	const { data, body } = frontMatter(readFileSync(postFile, 'utf8'));
	if (data.draft) fail(`${slug} is a draft: nothing is sent for a post that is not public.`);
	if (new Date(data.pubDate) > new Date()) fail(`${slug} publishes on ${new Date(data.pubDate).toISOString().slice(0, 10)}: nothing is sent before then.`);
	({ title, description } = data);
	tags = data.tags ?? [];
	article = body;
}

const dir = join(house, 'social', slug);
if (!existsSync(dir)) fail(`No social versions yet: ${dir} does not exist. Run the distributor first.`);
const text = (name) => (existsSync(join(dir, `${name}.md`)) ? readFileSync(join(dir, `${name}.md`), 'utf8').trim() : null);
const json = async (response, what) => {
	const body = await response.text();
	if (!response.ok) throw new Error(`${what}: HTTP ${response.status} ${body.slice(0, 200)}`);
	return body ? JSON.parse(body) : {};
};

const adapters = {
	async bluesky(body) {
		const { BLUESKY_HANDLE: handle, BLUESKY_APP_PASSWORD: password } = process.env;
		if (!handle || !password) return null;
		if ([...body].length > 300) throw new Error(`bluesky.md is ${[...body].length} characters; the limit is 300`);
		const pds = process.env.BLUESKY_PDS || 'https://bsky.social';
		const session = await json(
			await fetch(`${pds}/xrpc/com.atproto.server.createSession`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ identifier: handle, password }),
			}),
			'Bluesky sign-in',
		);
		const record = {
			$type: 'app.bsky.feed.post',
			text: body,
			createdAt: new Date().toISOString(),
			embed: { $type: 'app.bsky.embed.external', external: { uri: url, title, description } },
		};
		const made = await json(
			await fetch(`${pds}/xrpc/com.atproto.repo.createRecord`, {
				method: 'POST',
				headers: { 'content-type': 'application/json', authorization: `Bearer ${session.accessJwt}` },
				body: JSON.stringify({ repo: session.did, collection: 'app.bsky.feed.post', record }),
			}),
			'Bluesky post',
		);
		return `https://bsky.app/profile/${handle}/post/${made.uri.split('/').pop()}`;
	},
	async mastodon(body) {
		const { MASTODON_URL: server, MASTODON_TOKEN: token } = process.env;
		if (!server || !token) return null;
		const status = body.includes(url) ? body : `${body}\n\n${url}`;
		if ([...status].length > 500) throw new Error(`mastodon.md is ${[...status].length} characters with its link; the limit is 500`);
		const made = await json(
			await fetch(`${server.replace(/\/$/, '')}/api/v1/statuses`, {
				method: 'POST',
				headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'idempotency-key': `mh-${slug}` },
				body: JSON.stringify({ status, visibility: 'public' }),
			}),
			'Mastodon post',
		);
		return made.url;
	},
	async devto() {
		const key = process.env.DEVTO_API_KEY;
		if (!key || !article) return null;
		const made = await json(
			await fetch('https://dev.to/api/articles', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'api-key': key },
				body: JSON.stringify({
					article: {
						title,
						description,
						body_markdown: `${article.trim()}\n\n---\n\n*Originally published at [${new URL(url).host}](${url}).*`,
						published: true,
						canonical_url: url,
						tags: tags.map((t) => t.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean).slice(0, 4),
					},
				}),
			}),
			'dev.to article',
		);
		return made.url;
	},
};

// where a person finishes a channel this script can't post to
const q = encodeURIComponent;
const handoff = {
	x: () => `https://x.com/intent/post?text=${q(`${(text('x') ?? title).split(/\n---\n/)[0].trim()}`)}`,
	linkedin: () => `https://www.linkedin.com/feed/?shareActive=true&text=${q(text('linkedin') ?? `${title}\n\n${url}`)}`,
	reddit: () => `https://www.reddit.com/submit?url=${q(url)}&title=${q(title)}`,
	hackernews: () => `https://news.ycombinator.com/submitlink?u=${q(url)}&t=${q(title)}`,
	youtube: () => 'https://studio.youtube.com/',
};

const { channels } = config();
const posted = (state.posted[slug] ??= {});
const report = { slug, url, sent: {}, skipped: {}, left: {} };

// nothing goes out for a page that is not up yet
if (!dryRun) {
	const live = await fetch(url, { method: 'HEAD' }).then((r) => r.ok, () => false);
	if (!live) fail(`${url} is not live yet (the deploy may still be running). Nothing was sent; run this again later.`);
}

for (const [channel, mode] of Object.entries(channels)) {
	if (only && !only.includes(channel)) continue;
	if (posted[channel]) {
		report.skipped[channel] = `already posted: ${posted[channel].url}`;
		continue;
	}
	const adapter = adapters[channel];
	const body = text(channel);
	if (mode === 'auto' && adapter) {
		if (channel !== 'devto' && !body) {
			report.skipped[channel] = `no ${channel}.md`;
			continue;
		}
		if (dryRun) {
			report.sent[channel] = '(dry run: not sent)';
			continue;
		}
		try {
			const link = await adapter(body);
			if (link) {
				posted[channel] = { url: link, date: today() };
				report.sent[channel] = link;
				continue;
			}
		} catch (error) {
			report.skipped[channel] = `failed: ${error.message}`;
			continue;
		}
	}
	if (mode === 'off') continue;
	report.left[channel] = handoff[channel]?.() ?? `media-house/social/${slug}/${channel}.md`;
}

if (!dryRun) writeJson(ledgerFile, state);

// The outbox: every channel still waiting, for every post, newest first.
const waiting = [];
for (const entry of readdirSync(join(house, 'social'), { withFileTypes: true }).filter((e) => e.isDirectory())) {
	const done = state.posted[entry.name] ?? {};
	const open = Object.entries(channels).filter(([c, mode]) => mode !== 'off' && !done[c] && existsSync(join(house, 'social', entry.name, `${c}.md`)));
	if (open.length) waiting.push({ slug: entry.name, open: open.map(([c]) => c) });
}
const outbox = [
	'# Outbox',
	'',
	'Posts the media house wrote but could not send itself. Each line opens the channel with the text ready, or names the file to paste from. Once one is posted, run `npm run mh:publish -- record <slug> <channel> <url>` and it leaves this list.',
	'',
	...(waiting.length
		? waiting.flatMap(({ slug: s, open }) => [
				`## ${s}`,
				'',
				...open.map((c) => `- **${c}**: [text](social/${s}/${c}.md)${s === slug && report.left[c]?.startsWith('http') ? ` · [open it ready to post](${report.left[c]})` : ''}`),
				'',
			])
		: ['Nothing is waiting.', '']),
];
if (!dryRun) writeFileSync(join(house, 'outbox.md'), outbox.join('\n'));

console.log(JSON.stringify(report, null, 2));
