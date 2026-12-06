// @ts-check
import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';
import { baseLinks } from './src/lib/base-links.mjs';
import { SKETCH_LANG, sketchPlugin } from './src/lib/sketch/plugin.mjs';

/**
 * The site URL and base path are worked out from the host's environment, so
 * the same repo deploys to GitHub Pages, Vercel, Netlify or Cloudflare Pages
 * without editing this file. Set SITE_URL yourself only to override.
 */
const withProtocol = (/** @type {string | undefined} */ v) =>
	v ? (v.startsWith('http') ? v : `https://${v}`) : undefined;

const site =
	withProtocol(process.env.SITE_URL) ||
	withProtocol(process.env.VERCEL_PROJECT_PRODUCTION_URL) || // Vercel
	withProtocol(process.env.URL) || // Netlify
	withProtocol(process.env.CF_PAGES_URL) || // Cloudflare Pages
	'http://localhost:4321';

// GitHub project pages live under /<repo>/; everything else is served from /.
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');

export default defineConfig({
	site,
	base,
	trailingSlash: 'always',
	integrations: [mdx(), sitemap(), baseLinks()],
	markdown: {
		// ```sketch blocks in a post are drawn as hand-drawn illustrations, not shown as code
		processor: satteri({ hastPlugins: [sketchPlugin] }),
		syntaxHighlight: { type: 'shiki', excludeLangs: ['math', SKETCH_LANG] },
		shikiConfig: {
			themes: { light: 'github-light', dark: 'github-dark-dimmed' },
			defaultColor: false,
		},
	},
	fonts: [
		{
			provider: fontProviders.fontsource(),
			name: 'Figtree',
			cssVariable: '--font-figtree',
			weights: ['400', '500', '600'],
			styles: ['normal'],
			subsets: ['latin'],
			fallbacks: ['system-ui', 'sans-serif'],
		},
		{
			provider: fontProviders.fontsource(),
			name: 'Source Serif 4',
			cssVariable: '--font-source-serif',
			weights: ['400', '500', '600'],
			styles: ['normal', 'italic'],
			subsets: ['latin'],
			fallbacks: ['Georgia', 'serif'],
		},
		{
			provider: fontProviders.fontsource(),
			name: 'Architects Daughter',
			cssVariable: '--font-hand',
			weights: ['400'],
			styles: ['normal'],
			subsets: ['latin'],
			fallbacks: ['Bradley Hand', 'Segoe Print', 'cursive'],
		},
		{
			provider: fontProviders.fontsource(),
			name: 'Geist Mono',
			cssVariable: '--font-geist-mono',
			weights: ['400', '500'],
			styles: ['normal'],
			subsets: ['latin'],
			fallbacks: ['ui-monospace', 'monospace'],
		},
	],
});
