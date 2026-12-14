import type { MediaItem } from '../lib/cms/types';

export interface UploadOutcome {
	items: MediaItem[];
	errors: string[];
}

/** Vercel の関数に送れる大きさの上限は 4.5MB。余裕を見てこれを超えたら直接アップロードに切り替える。 */
const DIRECT_THRESHOLD = 4 * 1024 * 1024;

let directUploadAvailable: Promise<boolean> | undefined;
function canUploadDirect(): Promise<boolean> {
	directUploadAvailable ??= fetch('/api/kanri/media?info=1')
		.then((response) => (response.ok ? response.json() : { directUpload: false }))
		.then((data: { directUpload?: boolean }) => Boolean(data.directUpload))
		.catch(() => false);
	return directUploadAvailable;
}

/** 大きなファイルは、ブラウザから Vercel Blob へ直接送り、サーバーで取り込む。 */
async function uploadLarge(file: File): Promise<Response> {
	const { upload } = await import('@vercel/blob/client');
	const ext = (file.name.split('.').pop() ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
	// 一時ファイル名は英数字だけにする（元の名前は別に渡す）
	const tempPath = `tmp/${crypto.randomUUID()}/upload${ext ? `.${ext}` : ''}`;
	await upload(tempPath, file, { access: 'private', handleUploadUrl: '/api/kanri/media-token', multipart: file.size > 8 * 1024 * 1024 });
	return fetch('/api/kanri/media', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ tempPath, name: file.name }),
	});
}

/** ファイルを1つずつアップロードする（1つ失敗しても残りは続ける）。 */
export async function uploadFiles(
	files: File[],
	onProgress?: (done: number, total: number, current: string) => void,
): Promise<UploadOutcome> {
	const outcome: UploadOutcome = { items: [], errors: [] };
	for (const [index, file] of files.entries()) {
		onProgress?.(index, files.length, file.name);
		try {
			let response: Response;
			if (file.size > DIRECT_THRESHOLD && (await canUploadDirect())) {
				response = await uploadLarge(file);
			} else {
				const body = new FormData();
				body.append('files', file);
				response = await fetch('/api/kanri/media', { method: 'POST', body });
			}
			const data = (await response.json().catch(() => ({}))) as { items?: MediaItem[]; errors?: string[]; error?: string };
			if (response.status === 401) {
				outcome.errors.push('ログインの有効期限が切れました。ページを再読み込みして、もう一度ログインしてください。');
				break;
			}
			if (data.items) outcome.items.push(...data.items);
			if (data.errors) outcome.errors.push(...data.errors);
			if (data.error) outcome.errors.push(`${file.name}: ${data.error}`);
			if (!response.ok && !data.error && !data.errors?.length) {
				outcome.errors.push(`${file.name}: アップロードに失敗しました（${response.status}）。`);
			}
		} catch {
			outcome.errors.push(`${file.name}: 通信に失敗しました。`);
		}
	}
	onProgress?.(files.length, files.length, '');
	return outcome;
}

export async function fetchMedia(kind: 'image' | 'file' | 'all', query: string): Promise<MediaItem[]> {
	const params = new URLSearchParams();
	if (kind !== 'all') params.set('kind', kind);
	if (query) params.set('q', query);
	const response = await fetch(`/api/kanri/media?${params}`);
	if (!response.ok) throw new Error(String(response.status));
	const data = (await response.json()) as { items: MediaItem[] };
	return data.items;
}
