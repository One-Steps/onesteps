import { FILES } from './paths';
import { seedWorks } from './seed';
import { mutateJson, readJson } from './store';
import type { WorkItem, WorkRow, WorkStatus } from './types';
import { isAssetUrl, randomId, str } from './validators';

/** 詳細に並べられる「見出し：文章」の最大数 */
export const MAX_WORK_ROWS = 8;

const byOrder = (a: WorkItem, b: WorkItem) => a.order - b.order || a.createdAt.localeCompare(b.createdAt);

/** 表示順（小さい順） */
export async function listWorks(): Promise<WorkItem[]> {
	const items = await readJson(FILES.works, () => seedWorks);
	return [...items].sort(byOrder);
}

export async function getWork(id: string): Promise<WorkItem | undefined> {
	return (await listWorks()).find((w) => w.id === id);
}

/** 公開サイトに出す開発実績 */
export async function getPublicWorks(): Promise<WorkItem[]> {
	return (await listWorks()).filter((w) => w.status === 'published');
}

export type WorkInput = Pick<WorkItem, 'industry' | 'title' | 'image' | 'rows' | 'note' | 'status'> & {
	/** 空なら、新規は末尾、編集は今のまま */
	order: string;
};
export type WorkErrors = Partial<Record<keyof WorkInput, string>>;

export function parseWorkForm(form: FormData): WorkInput {
	const labels = form.getAll('rowLabel').map((v) => String(v).trim());
	const texts = form.getAll('rowText').map((v) => String(v).replace(/\r\n/g, '\n').trim());
	const rows: WorkRow[] = [];
	// 文章が空の行は捨てる（見出しだけ入っている行も同じ）
	texts.forEach((text, i) => {
		if (text) rows.push({ label: labels[i] ?? '', text });
	});
	const status = str(form, 'status');
	return {
		industry: str(form, 'industry'),
		title: str(form, 'title'),
		image: str(form, 'image'),
		rows,
		note: str(form, 'note'),
		order: str(form, 'order'),
		status: (status === 'draft' ? 'draft' : 'published') as WorkStatus,
	};
}

export function validateWork(input: WorkInput): WorkErrors {
	const errors: WorkErrors = {};
	if (!input.industry) errors.industry = '業界を入力してください。';
	else if (input.industry.length > 30) errors.industry = '業界は30文字以内にしてください。';

	if (!input.title) errors.title = 'タイトルを入力してください。';
	else if (input.title.length > 100) errors.title = 'タイトルは100文字以内にしてください。';

	if (!isAssetUrl(input.image)) errors.image = '画像は、アップロードした画像か https:// で始まる URL を指定してください。';

	if (input.rows.length === 0) errors.rows = '詳細の文章を1つ以上入力してください。';
	else if (input.rows.length > MAX_WORK_ROWS) errors.rows = `詳細は${MAX_WORK_ROWS}項目までです。`;
	else if (input.rows.some((r) => !r.label)) errors.rows = '文章を入れた項目には、見出し（課題・つくったものなど）も入力してください。';
	else if (input.rows.some((r) => r.label.length > 20)) errors.rows = '見出しは20文字以内にしてください。';
	else if (input.rows.some((r) => r.text.length > 1000)) errors.rows = '1つの項目は1000文字以内にしてください。';

	if (input.note.length > 200) errors.note = '注記は200文字以内にしてください。';
	if (input.order && !/^\d{1,5}$/.test(input.order)) errors.order = '表示順は、0以上の整数で入力してください。';
	return errors;
}

type SaveResult = { ok: true; id: string } | { ok: false; errors: WorkErrors };

export async function saveWork(input: WorkInput, id: string | null): Promise<SaveResult> {
	const errors = validateWork(input);
	if (Object.keys(errors).length > 0) return { ok: false, errors };

	const { order, ...fields } = input;
	return mutateJson<WorkItem[], SaveResult>(FILES.works, () => seedWorks, (items) => {
		const now = new Date().toISOString();
		const nextOrder = items.reduce((max, w) => Math.max(max, w.order), 0) + 10;
		if (id) {
			const existing = items.find((w) => w.id === id);
			if (!existing) {
				return { next: items, result: { ok: false, errors: { title: '編集中の開発実績が見つかりません（削除された可能性があります）。' } } };
			}
			const saved: WorkItem = { ...existing, ...fields, order: order ? Number(order) : existing.order, updatedAt: now };
			return { next: items.map((w) => (w.id === id ? saved : w)), result: { ok: true, id } };
		}
		const created: WorkItem = { ...fields, id: randomId(10), order: order ? Number(order) : nextOrder, createdAt: now, updatedAt: now };
		return { next: [...items, created], result: { ok: true, id: created.id } };
	});
}

export function deleteWorks(ids: string[]): Promise<number> {
	const set = new Set(ids);
	return mutateJson<WorkItem[], number>(FILES.works, () => seedWorks, (items) => {
		const next = items.filter((w) => !set.has(w.id));
		return { next, result: items.length - next.length };
	});
}

export function setWorksStatus(ids: string[], status: WorkStatus): Promise<number> {
	const set = new Set(ids);
	return mutateJson<WorkItem[], number>(FILES.works, () => seedWorks, (items) => {
		let count = 0;
		const now = new Date().toISOString();
		const next = items.map((w) => {
			if (!set.has(w.id)) return w;
			count++;
			return { ...w, status, updatedAt: now };
		});
		return { next, result: count };
	});
}
