import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { postTypes, type PostType } from './site.config';

const typeKeys = Object.keys(postTypes) as [PostType, ...PostType[]];

/** Blog posts: Markdown or MDX files in src/content/posts/. */
const posts = defineCollection({
	loader: glob({ base: './src/content/posts', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		type: z.enum(typeKeys).default('note'),
		tags: z.array(z.string()).default([]),
		draft: z.boolean().default(false),
		/** A short video for the post, under public/ (e.g. /videos/my-post.mp4). */
		video: z.string().optional(),
		/**
		 * Where the post's facts come from, as paths in the project's repo (media-house/config.json):
		 * "docs/research/findings.md#f75". Listed under the post, and checked by `npm run mh:facts`.
		 */
		sources: z.array(z.string()).default([]),
		/** Numbers worked out from sourced ones, for the same check. */
		derived: z.array(z.object({ value: z.coerce.string(), from: z.string() })).default([]),
		/** Numbers in the prose that claim nothing, for the same check. */
		asides: z.array(z.coerce.string()).default([]),
	}),
});

/**
 * Benchmark reports: one JSON file per report in src/content/benchmarks/.
 * A report page is generated from the data alone; prose is optional and lives
 * in src/content/benchmark-notes/<same-name>.md.
 */
const benchmarks = defineCollection({
	loader: glob({ base: './src/content/benchmarks', pattern: '**/*.json' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		tags: z.array(z.string()).default([]),
		draft: z.boolean().default(false),
		/** True for illustrative numbers. Shows a banner on the report. */
		sample: z.boolean().default(false),
		harness: z.object({
			app: z.string(),
			appVersion: z.string().optional(),
			runtime: z.string().optional(),
			runtimeCommit: z.string().optional(),
			contextSize: z.number().optional(),
			promptTokens: z.number().optional(),
			generatedTokens: z.number().optional(),
			runsPerConfig: z.number().optional(),
			notes: z.string().optional(),
		}),
		devices: z.array(
			z.object({
				id: z.string(),
				name: z.string(),
				soc: z.string().optional(),
				ramGB: z.number().optional(),
				os: z.string().optional(),
			}),
		),
		models: z.array(
			z.object({
				id: z.string(),
				name: z.string(),
				params: z.string().optional(),
				quant: z.string().optional(),
				sizeGB: z.number().optional(),
			}),
		),
		results: z.array(
			z.object({
				device: z.string(),
				model: z.string(),
				backend: z.string().default('cpu'),
				threads: z.number().optional(),
				/** Generation speed, tokens per second. The only required metric. */
				genTps: z.number(),
				promptTps: z.number().optional(),
				ttftMs: z.number().optional(),
				loadTimeS: z.number().optional(),
				peakRamMB: z.number().optional(),
				/** Generation speed after sustained load, to show thermal throttling. */
				sustainedGenTps: z.number().optional(),
				notes: z.string().optional(),
			}),
		),
	}),
});

/** Optional written analysis for a benchmark report, matched by file name. */
const benchmarkNotes = defineCollection({
	loader: glob({ base: './src/content/benchmark-notes', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		video: z.string().optional(),
		sources: z.array(z.string()).default([]),
		derived: z.array(z.object({ value: z.coerce.string(), from: z.string() })).default([]),
		asides: z.array(z.coerce.string()).default([]),
	}),
});

/** Project landing pages: Markdown files in src/content/projects/. */
const projects = defineCollection({
	loader: glob({ base: './src/content/projects', pattern: '**/*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			name: z.string(),
			tagline: z.string(),
			description: z.string(),
			status: z.string().default('In development'),
			platforms: z.array(z.string()).default([]),
			builtOn: z.array(z.string()).default([]),
			order: z.number().default(0),
			/** Posts and benchmark reports carrying this tag are listed on the project's page. */
			tag: z.string().optional(),
			screenshot: image().optional(),
			links: z
				.array(z.object({ label: z.string(), href: z.string(), primary: z.boolean().default(false) }))
				.default([]),
			features: z.array(z.object({ title: z.string(), body: z.string() })).default([]),
		}),
});

export const collections = { posts, benchmarks, benchmarkNotes, projects };
