import type { MediaItem } from '../lib/cms/types';

export interface UploadOutcome {
	items: MediaItem[];
	errors: string[];
}

/** ファイルを1つずつアップロードする（1つ失敗しても残りは続ける）。 */
export async function uploadFiles(
	files: File[],
	onProgress?: (done: number, total: number, current: string) => void,
): Promise<UploadOutcome> {
	const outcome: UploadOutcome = { items: [], errors: [] };
	for (const [index, file] of files.entries()) {
		onProgress?.(index, files.length, file.name);
		const body = new FormData();
		body.append('files', file);
		try {
			const response = await fetch('/api/kanri/media', { method: 'POST', body });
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
