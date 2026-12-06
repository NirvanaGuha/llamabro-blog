// Draws the ```sketch blocks in Markdown and MDX when the site is built (see render.mjs).
// It is a plugin for Sätteri, Astro's Markdown processor, and is added in astro.config.mjs.
import { fileURLToPath } from 'node:url';
import { sketch, toHast } from './render.mjs';

/** The language of the blocks this plugin draws. Keep it out of syntax highlighting. */
export const SKETCH_LANG = 'sketch';

/** @type {import('satteri').HastPluginEntry} */
export const sketchPlugin = ({ fileURL }) => ({
	name: 'sketch',
	element: {
		filter: ['pre'],
		visit(node, ctx) {
			const code = node.children?.find((child) => child.type === 'element' && child.tagName === 'code');
			if (!code || code.type !== 'element' || code.data?.lang !== SKETCH_LANG) return;
			try {
				return toHast(sketch(ctx.textContent(code)));
			} catch (error) {
				// a picture that cannot be drawn stops the build: better no deploy than a post with a hole in it
				const where = fileURL ? fileURLToPath(fileURL) : 'a Markdown file';
				throw new Error(`Sketch in ${where}: ${error.message}`, { cause: error });
			}
		},
	},
});
