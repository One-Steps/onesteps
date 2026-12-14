import type { APIRoute } from 'astro';
import { CONTENT_TYPES } from '../../lib/cms/media';
import { safeRelative, storage } from '../../lib/cms/storage';

export const prerender = false;

/**
 * アップロードされた画像・資料を配信する。
 * 保存先（自前サーバーでは DATA_DIR/uploads、Vercel では非公開の Blob）は
 * 直接公開されていないため、ここで読み出して返す。
 */
export const GET: APIRoute = async ({ params }) => {
	const relative = safeRelative(params.path ?? '');
	if (!relative) return new Response('Not found', { status: 404 });

	const ext = relative.split('.').pop()?.toLowerCase() ?? '';
	const contentType = Object.hasOwn(CONTENT_TYPES, ext) ? CONTENT_TYPES[ext] : undefined;
	if (!contentType) return new Response('Not found', { status: 404 });

	let stored;
	try {
		stored = await storage().readFile(relative);
	} catch (error) {
		console.error('[uploads]', error);
		return new Response('Service unavailable', { status: 503 });
	}
	if (!stored) return new Response('Not found', { status: 404 });

	const isImage = contentType.startsWith('image/');
	const isInline = isImage || contentType === 'application/pdf';
	const fileName = encodeURIComponent(relative.split('/').pop() ?? 'download');
	const headers: Record<string, string> = {
		'Content-Type': contentType,
		// ファイル名にランダムな文字列が入っていて、中身は変わらないので長く保存してよい（CDN にも保存させる）
		'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
		'X-Content-Type-Options': 'nosniff',
		'Content-Disposition': `${isInline ? 'inline' : 'attachment'}; filename*=UTF-8''${fileName}`,
	};
	if (stored.size !== undefined && stored.body instanceof Uint8Array) headers['Content-Length'] = String(stored.size);
	// 画像は、万一スクリプトが紛れていても実行されないようにする（PDF は閲覧に支障が出るため対象外）
	if (isImage) headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
	return new Response(stored.body as BodyInit, { headers });
};
