import type { APIRoute } from 'astro';
import { listMedia, MAX_FILE_BYTES, saveUpload, TEMP_UPLOAD_PATTERN } from '../../../lib/cms/media';
import { supportsDirectUpload } from '../../../lib/cms/storage';
import type { MediaItem } from '../../../lib/cms/types';

export const prerender = false;

/** 画像・ファイルの一覧（選択画面用）。?kind=image|file&q=検索語 */
export const GET: APIRoute = async ({ url }) => {
	// 画面側が、大きなファイルを Blob へ直接送れる環境かを確かめるための問い合わせ
	if (url.searchParams.has('info')) return Response.json({ directUpload: supportsDirectUpload() });
	const kind = url.searchParams.get('kind');
	const query = (url.searchParams.get('q') ?? '').trim().toLowerCase();
	let items: MediaItem[] = await listMedia();
	if (kind === 'image' || kind === 'file') items = items.filter((m) => m.kind === kind);
	if (query) items = items.filter((m) => m.name.toLowerCase().includes(query) || m.alt.toLowerCase().includes(query));
	return Response.json({ items });
};

/**
 * ブラウザから Blob へ直接送った一時ファイル（tmp/...）を取り込む。
 * 中身の確認・画像の縮小・サムネイル作成をして保存し、一時ファイルは必ず消す。
 */
async function importTemp(tempPath: unknown, name: unknown): Promise<Response> {
	if (typeof tempPath !== 'string' || !TEMP_UPLOAD_PATTERN.test(tempPath) || !supportsDirectUpload()) {
		return Response.json({ error: 'アップロードの内容が正しくありません。' }, { status: 400 });
	}
	const { get, del } = await import('@vercel/blob');
	try {
		const result = await get(tempPath, { access: 'private', useCache: false });
		if (!result || result.statusCode !== 200) {
			return Response.json({ error: 'アップロードしたファイルが見つかりません。もう一度お試しください。' }, { status: 400 });
		}
		const data = await new Response(result.stream).arrayBuffer();
		const fileName = typeof name === 'string' && name ? name : (tempPath.split('/').pop() ?? 'upload');
		const saved = await saveUpload(new File([data], fileName));
		if (!saved.ok) return Response.json({ items: [], errors: [saved.error] }, { status: 400 });
		return Response.json({ items: [saved.item], errors: [] });
	} catch (error) {
		console.error('[upload:import]', error);
		return Response.json({ items: [], errors: ['保存中にエラーが発生しました。'] }, { status: 500 });
	} finally {
		await del(tempPath).catch(() => undefined);
	}
}

/** アップロード。複数ファイルを同時に受け取れる。 */
export const POST: APIRoute = async ({ request }) => {
	if ((request.headers.get('content-type') ?? '').includes('application/json')) {
		const body = (await request.json().catch(() => ({}))) as { tempPath?: unknown; name?: unknown };
		return importTemp(body.tempPath, body.name);
	}

	const length = Number(request.headers.get('content-length') ?? 0);
	if (length > MAX_FILE_BYTES + 1024 * 1024) {
		return Response.json({ error: 'ファイルが大きすぎます。' }, { status: 413 });
	}

	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		return Response.json({ error: 'アップロードの内容を読み取れませんでした。' }, { status: 400 });
	}

	const files = form.getAll('files').filter((value): value is File => value instanceof File);
	if (files.length === 0) return Response.json({ error: 'ファイルが選択されていません。' }, { status: 400 });

	const items: MediaItem[] = [];
	const errors: string[] = [];
	for (const file of files.slice(0, 20)) {
		try {
			const result = await saveUpload(file);
			if (result.ok) items.push(result.item);
			else errors.push(result.error);
		} catch (error) {
			console.error('[upload]', error);
			errors.push(`${file.name}: 保存中にエラーが発生しました。`);
		}
	}
	return Response.json({ items, errors }, { status: items.length === 0 ? 400 : 200 });
};
