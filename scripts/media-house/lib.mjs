// Shared by the media-house scripts: paths, the config and the two state files.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const house = join(root, 'media-house');
export const sourceDir = join(root, '.cache/source');
export const postsDir = join(root, 'src/content/posts');

export const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);
export const writeJson = (file, value) => {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, `${JSON.stringify(value, null, '\t')}\n`);
};

export const config = () => readJson(join(house, 'config.json'));
export const backlogFile = join(house, 'backlog.json');
export const ledgerFile = join(house, 'ledger.json');
export const backlog = () => readJson(backlogFile, { items: [] });
export const ledger = () => readJson(ledgerFile, { cursor: null, seen: {}, posted: {} });

export const git = (args, cwd = root) =>
	execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/** A Markdown file's front matter and body. */
export function frontMatter(text) {
	const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
	if (!match) return { data: {}, body: text };
	return { data: parseYaml(match[1]) ?? {}, body: text.slice(match[0].length) };
}

/** Where the site is served: the config, the environment, or GitHub Pages worked out from the remote. */
export function siteUrl() {
	const set = config().site?.url || process.env.SITE_URL;
	if (set) return set.replace(/\/$/, '');
	try {
		const remote = git(['remote', 'get-url', 'origin']);
		const match = /github\.com[:/]([^/]+)\/([^/.]+)/.exec(remote);
		if (match) {
			const [, owner, repo] = match;
			const isUserSite = repo.toLowerCase() === `${owner.toLowerCase()}.github.io`;
			return isUserSite ? `https://${repo.toLowerCase()}` : `https://${owner.toLowerCase()}.github.io/${repo}`;
		}
	} catch {
		// no remote: fall through
	}
	return '';
}

/** The text under an anchor: from its heading (or its <a id>) to the next heading of the same depth or higher. */
export function section(text, anchor) {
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

export const today = () => new Date().toISOString().slice(0, 10);

export function fail(message) {
	console.error(message);
	process.exit(1);
}
