import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
	if (!site) {
		return new Response('User-agent: *\nDisallow: /\n', {
			headers: { 'Content-Type': 'text/plain; charset=utf-8' },
		});
	}

	const sitemap = new URL('sitemap.xml', site);
	// 管理画面は検索に出さない
	const body = [`User-agent: *`, `Allow: /`, `Disallow: /kanri`, ``, `Sitemap: ${sitemap.href}`, ``].join('\n');

	return new Response(body, {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' },
	});
};
