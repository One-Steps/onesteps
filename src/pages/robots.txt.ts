import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
	if (!site) {
		return new Response('User-agent: *\nDisallow: /\n', {
			headers: { 'Content-Type': 'text/plain; charset=utf-8' },
		});
	}

	const sitemap = new URL('sitemap-index.xml', site);
	const body = [`User-agent: *`, `Allow: /`, ``, `Sitemap: ${sitemap.href}`, ``].join('\n');

	return new Response(body, {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' },
	});
};
