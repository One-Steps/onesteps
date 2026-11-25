import type { APIRoute } from 'astro';
import { promises as fs } from 'node:fs';
import { CONTENT_TYPES, resolveUpload } from '../../lib/cms/media';

export const prerender = false;

/**
 * アップロードされた画像・資料を配信する。
 * 保存先（DATA_DIR/uploads）は公開フォルダの外にあるため、ここで読み出して返す。
 */
export const GET: APIRoute = async ({ params }) => {
	const relative = params.path ?? '';
	const absolute = resolveUpload(relative);
	if (!absolute) return new Response('Not found', { status: 404 });

	const ext = relative.split('.').pop()?.toLowerCase() ?? '';
	const contentType = Object.hasOwn(CONTENT_TYPES, ext) ? CONTENT_TYPES[ext] : undefined;
	if (!contentType) return new Response('Not found', { status: 404 });

	let data: Buffer;
	try {
		data = await fs.readFile(absolute);
	} catch {
		return new Response('Not found', { status: 404 });
	}

	const isImage = contentType.startsWith('image/');
	const isInline = isImage || contentType === 'application/pdf';
	const fileName = encodeURIComponent(relative.split('/').pop() ?? 'download');
	const headers: Record<string, string> = {
		'Content-Type': contentType,
		'Content-Length': String(data.length),
		// ファイル名にランダムな文字列が入っていて、中身は変わらないので長く保存してよい
		'Cache-Control': 'public, max-age=31536000, immutable',
		'X-Content-Type-Options': 'nosniff',
		'Content-Disposition': `${isInline ? 'inline' : 'attachment'}; filename*=UTF-8''${fileName}`,
	};
	// 画像は、万一スクリプトが紛れていても実行されないようにする（PDF は閲覧に支障が出るため対象外）
	if (isImage) headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
	return new Response(new Uint8Array(data), { headers });
};
