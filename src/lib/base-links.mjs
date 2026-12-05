import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

/**
 * When the site is served from a sub-path (GitHub project pages live at
 * /<repo>/), root-relative links written in Markdown such as `/blog/foo/`
 * would point outside the site. After the build, this prefixes them with the
 * base path. It does nothing when the site is served from `/`.
 */
export function baseLinks() {
	let prefix = '';
	return {
		name: 'base-links',
		hooks: {
			'astro:config:done': ({ config }) => {
				prefix = config.base.replace(/\/$/, '');
			},
			'astro:build:done': async ({ dir }) => {
				if (!prefix) return;
				const root = fileURLToPath(dir);
				const files = (await readdir(root, { recursive: true })).filter((f) => f.endsWith('.html'));
				// href="/x" or src="/x", but not "//host" and not already under the base path.
				const pattern = /\b(href|src)="\/(?!\/)([^"]*)"/g;
				await Promise.all(
					files.map(async (file) => {
						const path = join(root, file);
						const html = await readFile(path, 'utf8');
						const fixed = html.replace(pattern, (match, attr, rest) =>
							`/${rest}` === prefix || `/${rest}`.startsWith(`${prefix}/`) ? match : `${attr}="${prefix}/${rest}"`,
						);
						if (fixed !== html) await writeFile(path, fixed);
					}),
				);
			},
		},
	};
}
