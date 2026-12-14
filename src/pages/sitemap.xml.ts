import type { APIRoute } from 'astro';
import { getNewsYears, getPublicPosts } from '../lib/cms/news';
import { getCategories } from '../lib/cms/categories';
import { demos } from '../config/demos';

export const prerender = false;

const escapeXml = (value: string) =>
	value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 公開中のお知らせに合わせて、サイトマップを自動で作る。 */
export const GET: APIRoute = async ({ site }) => {
	if (!site) return new Response('Not found', { status: 404 });

	const [posts, years, categories] = await Promise.all([getPublicPosts(), getNewsYears(), getCategories()]);
	const entries: { path: string; lastmod?: string }[] = [
		{ path: '/' },
		{ path: '/about' },
		{ path: '/security-policy' },
		{ path: '/privacy' },
		{ path: '/cookie-policy' },
		{ path: '/ai-for-manufacturing' },
		{ path: '/ai-for-manufacturing/download' },
		{ path: '/ai-for-training' },
		{ path: '/ai-development' },
		{ path: '/ai-for-consulting' },
		{ path: '/contact' },
		{ path: '/demos' },
		...demos.map((d) => ({ path: `/demos/${d.slug}` })),
		{ path: '/exhibitions' },
		{ path: '/news', lastmod: posts[0]?.updatedAt },
		...categories.map((c) => ({ path: `/news/category/${c.slug}` })),
		...years.map((y) => ({ path: `/news/year/${y}` })),
		...posts.filter((p) => !p.externalUrl || p.body).map((p) => ({ path: `/news/${p.slug}`, lastmod: p.updatedAt })),
	];

	const body = entries
		.map(({ path, lastmod }) => {
			const loc = escapeXml(new URL(path, site).href);
			const mod = lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : '';
			return `<url><loc>${loc}</loc>${mod}</url>`;
		})
		.join('');

	return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`, {
		headers: { 'Content-Type': 'application/xml; charset=utf-8' },
	});
};
