import { defineMiddleware } from 'astro:middleware';

/**
 * Every link that leaves the site opens in a new tab.
 *
 * It is done here, on the finished HTML of each page, so it holds for links written anywhere:
 * in a post's Markdown, in a component, in site.config.ts. Nobody has to remember an attribute.
 * `rel="noopener noreferrer"` keeps the new tab from reaching back into this one.
 */
export const onRequest = defineMiddleware(async (context, next) => {
	const response = await next();
	if (!response.headers.get('content-type')?.includes('text/html')) return response;

	const own = new Set([context.url.host, context.site?.host]);
	const html = (await response.text()).replace(/<a\b([^>]*?)\shref="(https?:\/\/[^"]+)"([^>]*)>/g, (tag, before, url, after) => {
		if (/\starget=/.test(before + after)) return tag;
		let host = '';
		try {
			host = new URL(url).host;
		} catch {
			return tag;
		}
		return own.has(host) ? tag : `<a${before} href="${url}"${after} target="_blank" rel="noopener noreferrer">`;
	});

	const headers = new Headers(response.headers);
	headers.delete('content-length');
	return new Response(html, { status: response.status, statusText: response.statusText, headers });
});
