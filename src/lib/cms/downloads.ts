import { FILES } from './paths';
import { seedDownloads } from './seed';
import { mutateJson, readJson } from './store';
import type { DownloadItem, DownloadStatus } from './types';
import { isAssetUrl, isLinkUrl, randomId, str } from './validators';

/** 並び順は配列の順番そのまま（管理画面の「上へ・下へ」で変更）。 */
export function listDownloads(): Promise<DownloadItem[]> {
	return readJson(FILES.downloads, () => seedDownloads);
}

/** 公開サイトに出す資料（下書きは除く）。 */
export async function getPublicDownloads(): Promise<DownloadItem[]> {
	return (await listDownloads()).filter((d) => d.status !== 'draft');
}

export async function getDownload(id: string): Promise<DownloadItem | undefined> {
	return (await listDownloads()).find((d) => d.id === id);
}

export type DownloadInput = Pick<DownloadItem, 'title' | 'description' | 'image' | 'href' | 'status'>;
export type DownloadErrors = Partial<Record<keyof DownloadInput, string>>;

export function parseDownloadForm(form: FormData): DownloadInput {
	const status = str(form, 'status');
	return {
		title: str(form, 'title'),
		description: str(form, 'description'),
		image: str(form, 'image'),
		href: str(form, 'href'),
		status: (['published', 'draft', 'comingSoon'].includes(status) ? status : 'published') as DownloadStatus,
	};
}

export function validateDownload(input: DownloadInput): DownloadErrors {
	const errors: DownloadErrors = {};
	const soon = input.status === 'comingSoon';
	if (!soon && !input.title) errors.title = '資料のタイトルを入力してください。';
	if (input.title.length > 120) errors.title = 'タイトルは120文字以内にしてください。';
	if (input.description.length > 200) errors.description = '説明は200文字以内にしてください。';
	if (!isAssetUrl(input.image)) errors.image = '画像は、アップロードした画像か https:// で始まる URL を指定してください。';
	if (!isLinkUrl(input.href)) errors.href = 'ダウンロード先は https:// で始まる URL か、アップロードしたファイルを指定してください。';
	else if (input.status === 'published' && !input.href) errors.href = '公開する資料にはダウンロード先（ファイルまたは URL）が必要です。';
	return errors;
}

type SaveResult = { ok: true; id: string } | { ok: false; errors: DownloadErrors };

export async function saveDownload(input: DownloadInput, id: string | null): Promise<SaveResult> {
	const errors = validateDownload(input);
	if (Object.keys(errors).length > 0) return { ok: false, errors };

	return mutateJson<DownloadItem[], SaveResult>(FILES.downloads, () => seedDownloads, (items) => {
		const now = new Date().toISOString();
		if (id) {
			const existing = items.find((d) => d.id === id);
			if (!existing) {
				return { next: items, result: { ok: false, errors: { title: '編集中の資料が見つかりません（削除された可能性があります）。' } } };
			}
			const saved: DownloadItem = { ...existing, ...input, updatedAt: now };
			return { next: items.map((d) => (d.id === id ? saved : d)), result: { ok: true, id } };
		}
		const created: DownloadItem = { ...input, id: randomId(10), createdAt: now, updatedAt: now };
		return { next: [...items, created], result: { ok: true, id: created.id } };
	});
}

export function deleteDownload(id: string): Promise<boolean> {
	return mutateJson<DownloadItem[], boolean>(FILES.downloads, () => seedDownloads, (items) => {
		const next = items.filter((d) => d.id !== id);
		return { next, result: next.length !== items.length };
	});
}

export function setDownloadStatus(id: string, status: DownloadStatus): Promise<void> {
	return mutateJson<DownloadItem[], void>(FILES.downloads, () => seedDownloads, (items) => ({
		next: items.map((d) => (d.id === id ? { ...d, status, updatedAt: new Date().toISOString() } : d)),
		result: undefined,
	}));
}

export function moveDownload(id: string, direction: 'up' | 'down'): Promise<void> {
	return mutateJson<DownloadItem[], void>(FILES.downloads, () => seedDownloads, (items) => {
		const i = items.findIndex((d) => d.id === id);
		const j = direction === 'up' ? i - 1 : i + 1;
		if (i < 0 || j < 0 || j >= items.length) return { next: items, result: undefined };
		const next = [...items];
		[next[i], next[j]] = [next[j], next[i]];
		return { next, result: undefined };
	});
}
