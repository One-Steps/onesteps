import { FILES } from './paths';
import { seedExhibitions } from './seed';
import { mutateJson, readJson } from './store';
import { exhibitionPhase, todayJst, type Exhibition, type ExhibitionStatus } from './types';
import { isAssetUrl, isLinkUrl, isValidDate, randomId, str } from './validators';

/** 開催日の新しい順 */
export async function listExhibitions(): Promise<Exhibition[]> {
	const items = await readJson(FILES.exhibitions, () => seedExhibitions);
	return [...items].sort((a, b) => b.startDate.localeCompare(a.startDate));
}

export async function getExhibition(id: string): Promise<Exhibition | undefined> {
	return (await listExhibitions()).find((e) => e.id === id);
}

/**
 * 公開サイトに出す展示会を、「これから・開催中」と「終了」に分けて返す。
 * 出展予定は開催が近い順、これまでの出展は新しい順。
 */
export async function getPublicExhibitions(): Promise<{ upcoming: Exhibition[]; past: Exhibition[] }> {
	const today = todayJst();
	const published = (await listExhibitions()).filter((e) => e.status === 'published');
	const upcoming = published
		.filter((e) => exhibitionPhase(e, today) !== 'past')
		.sort((a, b) => a.startDate.localeCompare(b.startDate));
	const past = published.filter((e) => exhibitionPhase(e, today) === 'past');
	return { upcoming, past };
}

export type ExhibitionInput = Pick<
	Exhibition,
	'name' | 'startDate' | 'endDate' | 'venue' | 'booth' | 'description' | 'image' | 'url' | 'status'
>;
export type ExhibitionErrors = Partial<Record<keyof ExhibitionInput, string>>;

export function parseExhibitionForm(form: FormData): ExhibitionInput {
	const status = str(form, 'status');
	return {
		name: str(form, 'name'),
		startDate: str(form, 'startDate'),
		endDate: str(form, 'endDate'),
		venue: str(form, 'venue'),
		booth: str(form, 'booth'),
		description: str(form, 'description'),
		image: str(form, 'image'),
		url: str(form, 'url'),
		status: (status === 'draft' ? 'draft' : 'published') as ExhibitionStatus,
	};
}

export function validateExhibition(input: ExhibitionInput): ExhibitionErrors {
	const errors: ExhibitionErrors = {};
	if (!input.name) errors.name = '展示会の名前を入力してください。';
	else if (input.name.length > 120) errors.name = '展示会の名前は120文字以内にしてください。';

	if (!input.startDate) errors.startDate = '開催日（初日）を入力してください。';
	else if (!isValidDate(input.startDate)) errors.startDate = '日付の形式が正しくありません。';

	if (input.endDate) {
		if (!isValidDate(input.endDate)) errors.endDate = '日付の形式が正しくありません。';
		else if (!errors.startDate && input.endDate < input.startDate) errors.endDate = '最終日は、初日と同じか、それより後の日付にしてください。';
	}

	if (input.venue.length > 120) errors.venue = '会場は120文字以内にしてください。';
	if (input.booth.length > 60) errors.booth = 'ブース番号は60文字以内にしてください。';
	if (input.description.length > 300) errors.description = '説明は300文字以内にしてください。';
	if (!isAssetUrl(input.image)) errors.image = '画像は、アップロードした画像か https:// で始まる URL を指定してください。';
	if (!isLinkUrl(input.url) || input.url.startsWith('#') || input.url.startsWith('mailto:')) {
		errors.url = 'リンク先は https:// で始まる URL を指定してください。';
	}
	return errors;
}

type SaveResult = { ok: true; id: string } | { ok: false; errors: ExhibitionErrors };

export async function saveExhibition(input: ExhibitionInput, id: string | null): Promise<SaveResult> {
	const errors = validateExhibition(input);
	if (Object.keys(errors).length > 0) return { ok: false, errors };

	return mutateJson<Exhibition[], SaveResult>(FILES.exhibitions, () => seedExhibitions, (items) => {
		const now = new Date().toISOString();
		if (id) {
			const existing = items.find((e) => e.id === id);
			if (!existing) {
				return { next: items, result: { ok: false, errors: { name: '編集中の展示会が見つかりません（削除された可能性があります）。' } } };
			}
			const saved: Exhibition = { ...existing, ...input, updatedAt: now };
			return { next: items.map((e) => (e.id === id ? saved : e)), result: { ok: true, id } };
		}
		const created: Exhibition = { ...input, id: randomId(10), createdAt: now, updatedAt: now };
		return { next: [...items, created], result: { ok: true, id: created.id } };
	});
}

export function deleteExhibitions(ids: string[]): Promise<number> {
	const set = new Set(ids);
	return mutateJson<Exhibition[], number>(FILES.exhibitions, () => seedExhibitions, (items) => {
		const next = items.filter((e) => !set.has(e.id));
		return { next, result: items.length - next.length };
	});
}

export function setExhibitionsStatus(ids: string[], status: ExhibitionStatus): Promise<number> {
	const set = new Set(ids);
	return mutateJson<Exhibition[], number>(FILES.exhibitions, () => seedExhibitions, (items) => {
		let count = 0;
		const now = new Date().toISOString();
		const next = items.map((e) => {
			if (!set.has(e.id)) return e;
			count++;
			return { ...e, status, updatedAt: now };
		});
		return { next, result: count };
	});
}
