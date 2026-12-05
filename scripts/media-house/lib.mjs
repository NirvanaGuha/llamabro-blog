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
			return isUserSite ? `https://${repo}` : `https://${owner}.github.io/${repo}`;
		}
	} catch {
		// no remote: fall through
	}
	return '';
}

export const today = () => new Date().toISOString().slice(0, 10);

export function fail(message) {
	console.error(message);
	process.exit(1);
}
