import type { APIRoute } from 'astro';
import { getBenchmarks } from '../../lib/content';

/** Publishes each report's raw data next to the report, so results can be checked and reused. */
export async function getStaticPaths() {
	return (await getBenchmarks()).map((report) => ({ params: { id: report.id }, props: { data: report.data } }));
}

export const GET: APIRoute = ({ props }) =>
	new Response(JSON.stringify(props.data, null, 2), {
		headers: { 'Content-Type': 'application/json; charset=utf-8' },
	});
