import { getCollection, type CollectionEntry } from 'astro:content';
import { postTypes, type PostType } from '../site.config';

/**
 * In production a piece is live when it is not a draft and its date has
 * arrived. The scheduled daily rebuild is what makes future-dated pieces
 * appear on their day. In `astro dev` everything shows, so drafts can be read.
 */
const isLive = (data: { draft: boolean; pubDate: Date }) =>
	import.meta.env.DEV || (!data.draft && data.pubDate.getTime() <= Date.now());

const newestFirst = (a: { data: { pubDate: Date } }, b: { data: { pubDate: Date } }) =>
	b.data.pubDate.getTime() - a.data.pubDate.getTime();

export const getPosts = async () => (await getCollection('posts', (e) => isLive(e.data))).sort(newestFirst);

export const getBenchmarks = async () =>
	(await getCollection('benchmarks', (e) => isLive(e.data))).sort(newestFirst);

export const getProjects = async () =>
	(await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);

/** One row in any listing: posts and benchmark reports share this shape. */
export interface Item {
	title: string;
	description: string;
	pubDate: Date;
	href: string;
	label: string;
	tags: readonly string[];
	/** Path of the generated social card, relative to /og/. */
	og: string;
}

export const postToItem = (p: CollectionEntry<'posts'>): Item => ({
	title: p.data.title,
	description: p.data.description,
	pubDate: p.data.pubDate,
	href: `/blog/${p.id}/`,
	label: postTypes[p.data.type as PostType].label,
	tags: p.data.tags,
	og: `blog/${p.id}`,
});

export const benchmarkToItem = (b: CollectionEntry<'benchmarks'>): Item => ({
	title: b.data.title,
	description: b.data.description,
	pubDate: b.data.pubDate,
	href: `/benchmarks/${b.id}/`,
	label: 'Benchmark',
	tags: b.data.tags,
	og: `benchmarks/${b.id}`,
});

/** Everything published, newest first. */
export async function getAllItems(): Promise<Item[]> {
	const [posts, benchmarks] = await Promise.all([getPosts(), getBenchmarks()]);
	return [...posts.map(postToItem), ...benchmarks.map(benchmarkToItem)].sort(
		(a, b) => b.pubDate.getTime() - a.pubDate.getTime(),
	);
}

export const tagSlug = (tag: string) =>
	tag
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

export const formatDate = (d: Date) =>
	d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Rough reading time from raw Markdown. */
export const readingTime = (body = '') => `${Math.max(1, Math.round(body.split(/\s+/).length / 220))} min read`;
