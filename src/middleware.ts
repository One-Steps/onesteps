import { defineMiddleware } from 'astro:middleware';
import { SESSION_COOKIE, verifySession } from './lib/cms/auth';
import { isCrossSite } from './lib/origin';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isAdminPath(pathname: string): boolean {
	return pathname === '/kanri' || pathname.startsWith('/kanri/') || pathname.startsWith('/api/kanri/');
}

export const onRequest = defineMiddleware(async (context, next) => {
	const { request, url, cookies, locals } = context;

	// ビルド時に作る固定ページ（リクエスト情報がない）は、ログイン確認の対象外
	if (context.isPrerendered) {
		locals.isAdmin = false;
		return next();
	}

	locals.isAdmin = await verifySession(cookies.get(SESSION_COOKIE)?.value);

	if (!isAdminPath(url.pathname)) return next();

	const isApi = url.pathname.startsWith('/api/');
	const isLogin = url.pathname === '/kanri/login';

	if (UNSAFE_METHODS.has(request.method) && isCrossSite(request, url)) {
		return new Response('Forbidden', { status: 403 });
	}

	if (!locals.isAdmin && !isLogin) {
		if (isApi) {
			return Response.json({ error: 'ログインが必要です。もう一度ログインしてください。' }, { status: 401 });
		}
		const back = encodeURIComponent(url.pathname + url.search);
		return context.redirect(`/kanri/login?next=${back}`);
	}

	const response = await next();
	// 管理画面は検索に出さず、キャッシュもさせず、他サイトへの埋め込みも禁止する
	const headers = new Headers(response.headers);
	headers.set('Cache-Control', 'no-store');
	headers.set('X-Robots-Tag', 'noindex, nofollow');
	headers.set('X-Frame-Options', 'DENY');
	headers.set('X-Content-Type-Options', 'nosniff');
	headers.set('Referrer-Policy', 'same-origin');
	return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
});
