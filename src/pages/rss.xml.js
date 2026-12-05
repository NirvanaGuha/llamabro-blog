import rss from '@astrojs/rss';
import { getAllItems } from '../lib/content';
import { href } from '../lib/url';
import { site } from '../site.config';

/** One feed for everything: posts and benchmark reports. */
export async function GET(context) {
	const items = await getAllItems();
	return rss({
		title: site.author,
		description: site.description,
		site: new URL(href('/'), context.site),
		items: items.map((item) => ({
			title: item.title,
			description: item.description,
			pubDate: item.pubDate,
			categories: [item.label, ...item.tags],
			link: href(item.href),
		})),
	});
}
