import type { APIRoute } from 'astro';
import { renderMarkdown } from '../../../lib/cms/markdown';

export const prerender = false;

/** 本文のプレビュー。公開ページと同じ変換を通す。 */
export const POST: APIRoute = async ({ request }) => {
	let markdown = '';
	try {
		const data = (await request.json()) as { markdown?: unknown };
		markdown = typeof data.markdown === 'string' ? data.markdown.slice(0, 100_000) : '';
	} catch {
		return Response.json({ error: '不正なリクエストです。' }, { status: 400 });
	}
	return Response.json({ html: renderMarkdown(markdown) });
};
