import type { APIRoute } from 'astro';
import { MAX_FILE_BYTES, TEMP_UPLOAD_PATTERN } from '../../../lib/cms/media';
import { supportsDirectUpload } from '../../../lib/cms/storage';

export const prerender = false;

/**
 * 大きなファイル用の、Vercel Blob への直接アップロードの許可証を発行する。
 * Vercel の関数はリクエストが 4.5MB までなので、それを超えるファイルはブラウザから直接送る。
 * （管理画面のログインが必要。ミドルウェアが /api/kanri/ を守っている。）
 */
export const POST: APIRoute = async ({ request }) => {
	if (!supportsDirectUpload()) {
		return Response.json({ error: 'この環境では直接アップロードは使えません。' }, { status: 501 });
	}
	const { handleUpload } = await import('@vercel/blob/client');
	try {
		const body = await request.json();
		const json = await handleUpload({
			body,
			request,
			onBeforeGenerateToken: async (pathname) => {
				if (!TEMP_UPLOAD_PATTERN.test(pathname)) throw new Error('保存先が正しくありません。');
				return {
					maximumSizeInBytes: MAX_FILE_BYTES,
					addRandomSuffix: false,
					allowOverwrite: false,
					validUntil: Date.now() + 10 * 60 * 1000,
				};
			},
		});
		return Response.json(json);
	} catch (error) {
		console.error('[media-token]', error);
		return Response.json({ error: '準備に失敗しました。' }, { status: 400 });
	}
};
