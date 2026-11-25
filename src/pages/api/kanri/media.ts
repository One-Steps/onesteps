import type { APIRoute } from 'astro';
import { listMedia, MAX_FILE_BYTES, saveUpload } from '../../../lib/cms/media';
import type { MediaItem } from '../../../lib/cms/types';

export const prerender = false;

/** 画像・ファイルの一覧（選択画面用）。?kind=image|file&q=検索語 */
export const GET: APIRoute = async ({ url }) => {
	const kind = url.searchParams.get('kind');
	const query = (url.searchParams.get('q') ?? '').trim().toLowerCase();
	let items: MediaItem[] = await listMedia();
	if (kind === 'image' || kind === 'file') items = items.filter((m) => m.kind === kind);
	if (query) items = items.filter((m) => m.name.toLowerCase().includes(query) || m.alt.toLowerCase().includes(query));
	return Response.json({ items });
};

/** アップロード。複数ファイルを同時に受け取れる。 */
export const POST: APIRoute = async ({ request }) => {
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
