import { readFile } from 'node:fs/promises';
import type { APIRoute } from 'astro';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { getAllItems, getProjects } from '../../lib/content';
import { site } from '../../site.config';

/**
 * Social cards. One PNG per post, benchmark report and project, plus a default,
 * drawn at build time from the title. Nothing to design or upload by hand.
 */
interface Card {
	title: string;
	label: string;
}

export async function getStaticPaths() {
	const [items, apps] = await Promise.all([getAllItems(), getProjects()]);
	const cards: { path: string; card: Card }[] = [
		{ path: 'default', card: { title: site.tagline, label: 'Local LLMs on mobile' } },
		...items.map((i) => ({ path: i.og, card: { title: i.title, label: i.label } })),
		...apps.map((a) => ({ path: `projects/${a.id}`, card: { title: `${a.data.name}: ${a.data.tagline}`, label: 'Project' } })),
	];
	return cards.map(({ path, card }) => ({ params: { path }, props: card }));
}

const font = (file: string) => readFile(new URL(`../../assets/fonts/${file}`, import.meta.url)).catch(() =>
	// Built output moves this module, so fall back to the project root.
	readFile(`${process.cwd()}/src/assets/fonts/${file}`),
);
const fonts = Promise.all([font('atkinson-regular.woff'), font('atkinson-bold.woff')]);

const el = (type: string, style: Record<string, unknown>, children?: unknown) => ({
	type,
	props: { style, children },
});

export const GET: APIRoute = async ({ props }) => {
	const { title, label } = props as Card;
	const [regular, bold] = await fonts;

	const svg = await satori(
		el(
			'div',
			{
				width: '100%',
				height: '100%',
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
				padding: '72px 80px',
				background: 'linear-gradient(135deg, #1a1030 0%, #0b0b0c 45%, #0b0b0c 60%, #2a170c 100%)',
				color: '#ecebef',
				fontFamily: 'Atkinson',
			},
			[
				el('div', { display: 'flex', fontSize: 26, color: '#f7883f', letterSpacing: 3 }, label.toUpperCase()),
				el(
					'div',
					{ display: 'flex', fontSize: title.length > 70 ? 56 : 68, fontWeight: 700, lineHeight: 1.15, letterSpacing: -1.5 },
					title,
				),
				el('div', { display: 'flex', justifyContent: 'space-between', fontSize: 28, color: '#98989d' }, [
					el('div', { display: 'flex', color: '#ecebef', fontWeight: 700 }, site.author),
					el('div', { display: 'flex' }, site.tagline),
				]),
			],
		) as never,
		{
			width: 1200,
			height: 630,
			fonts: [
				{ name: 'Atkinson', data: regular, weight: 400, style: 'normal' },
				{ name: 'Atkinson', data: bold, weight: 700, style: 'normal' },
			],
		},
	);

	const png = new Resvg(svg).render().asPng();
	return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
