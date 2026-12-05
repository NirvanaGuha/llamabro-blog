/**
 * The one file to edit to make this site yours.
 * Everything else (navigation, SEO tags, RSS, social cards) reads from here.
 */
export const site = {
	/** Your name. Used as the site title, in the header and in page metadata. */
	author: 'Suhel Chakraborty',

	/** One line under your name on the home page. */
	tagline: 'I build local LLM inference for phones.',

	/** Two or three sentences for the home page and search engines. */
	intro:
		'I work on mobile-first inference engines: getting open models to run well on the phone in your pocket, on its NPU, ' +
		'GPU or CPU, with nothing sent to a server. I build Llama Bro on top of llama.cpp, benchmark models on real devices, and write up what I find.',

	/** Shown in search results and link previews for the home page. */
	description:
		'Benchmarks, technical breakdowns and opinions on running LLMs locally on mobile devices, from the developer of Llama Bro.',

	/** Leave any of these empty ('') to hide it. */
	email: '',
	links: {
		github: 'https://github.com/whyisitworking',
		x: '',
		linkedin: '',
	},

	/** The "Work with me" page. Set `available` to false to switch the banner off. */
	hire: {
		available: true,
		availability: 'Open to full-time roles and freelance projects.',
		services: [
			{
				title: 'On-device inference integration',
				body: 'Getting llama.cpp running inside your Android app, on the NPU and GPU as well as the CPU: model loading, memory budgeting, streaming, and the native build work nobody enjoys.',
			},
			{
				title: 'Mobile LLM benchmarking',
				body: 'Which model, at which quantization, on which of your target devices. Measured on real hardware and written up as a report your team can make decisions from.',
			},
			{
				title: 'Performance and memory work',
				body: 'Prompt reading speed, time to first token, and staying inside the memory the OS will actually let you have. Usually that means finding out why a backend is slower than it should be.',
			},
		],
	},

	/** Top navigation, in order. */
	nav: [
		{ label: 'Blog', href: '/blog/' },
		{ label: 'Benchmarks', href: '/benchmarks/' },
		{ label: 'Apps', href: '/apps/' },
		{ label: 'About', href: '/about/' },
	],
} as const;

/** The kinds of post, in the order they are listed. Add one here and it gets its own page. */
export const postTypes = {
	breakdown: {
		label: 'Breakdown',
		plural: 'Technical breakdowns',
		slug: 'breakdowns',
		blurb: 'How things work under the hood, in enough detail to act on.',
	},
	opinion: {
		label: 'Opinion',
		plural: 'Opinions',
		slug: 'opinions',
		blurb: 'Positions I hold about local inference, and the reasoning behind them.',
	},
	note: {
		label: 'Note',
		plural: 'Notes',
		slug: 'notes',
		blurb: 'Short field notes: things worth knowing that do not need 2,000 words.',
	},
} as const;

export type PostType = keyof typeof postTypes;
