import { describe, expect, it, vi } from 'vitest';
import { parseWorkForm, validateWork, type WorkInput } from './works';

function formOf(entries: [string, string][]): FormData {
	const form = new FormData();
	for (const [k, v] of entries) form.append(k, v);
	return form;
}

const valid: WorkInput = {
	industry: '金融',
	title: '融資審査の判断を、根拠つきで支える',
	image: '',
	rows: [{ label: '課題', text: '経験に依存していました。' }],
	note: '',
	order: '',
	status: 'published',
};

describe('parseWorkForm', () => {
	it('見出しと文章を組にして読み取り、文章が空の項目は捨てる', () => {
		const input = parseWorkForm(
			formOf([
				['industry', ' 小売 '],
				['title', 'AIアバター'],
				['rowLabel', '課題'],
				['rowText', '接客を自動化したい'],
				['rowLabel', '設計のポイント'],
				['rowText', ''],
				['rowLabel', ''],
				['rowText', 'つくったもの本文'],
			]),
		);
		expect(input.industry).toBe('小売');
		expect(input.rows).toEqual([
			{ label: '課題', text: '接客を自動化したい' },
			{ label: '', text: 'つくったもの本文' },
		]);
		expect(input.status).toBe('published');
	});

	it('非公開を指定できる', () => {
		expect(parseWorkForm(formOf([['status', 'draft']])).status).toBe('draft');
	});
});

describe('validateWork', () => {
	it('正しい入力ならエラーなし', () => {
		expect(validateWork(valid)).toEqual({});
	});

	it('業界・タイトル・詳細は必須', () => {
		const errors = validateWork({ ...valid, industry: '', title: '', rows: [] });
		expect(Object.keys(errors).sort()).toEqual(['industry', 'rows', 'title']);
	});

	it('文章があるのに見出しが空の項目はエラー', () => {
		expect(validateWork({ ...valid, rows: [{ label: '', text: '本文' }] }).rows).toBeDefined();
	});

	it('表示順は整数のみ', () => {
		expect(validateWork({ ...valid, order: '10' })).toEqual({});
		expect(validateWork({ ...valid, order: 'abc' }).order).toBeDefined();
	});

	it('画像は自サイトのアップロードか https のみ', () => {
		expect(validateWork({ ...valid, image: '/uploads/2026/12/a.webp' })).toEqual({});
		expect(validateWork({ ...valid, image: 'javascript:alert(1)' }).image).toBeDefined();
	});
});

describe('保存・並び順・公開（一時フォルダ上）', () => {
	it('追加すると末尾に並び、非公開にするとサイトに出ず、削除できる', async () => {
		const { mkdtemp, rm } = await import('node:fs/promises');
		const { tmpdir } = await import('node:os');
		const { join } = await import('node:path');
		const dir = await mkdtemp(join(tmpdir(), 'works-'));
		vi.resetModules();
		vi.stubEnv('DATA_DIR', dir);
		try {
			// DATA_DIR は読み込み時に決まるので、設定したあとで読み込み直す
			const works = await import('./works');
			const before = await works.listWorks();
			expect(before.length).toBeGreaterThan(0); // 初期データ（data/ に保存されるまで）

			const saved = await works.saveWork({ ...valid, industry: '物流', title: 'テスト実績', image: '/uploads/2026/12/a.webp' }, null);
			expect(saved.ok).toBe(true);
			if (!saved.ok) return;

			const all = await works.listWorks();
			expect(all.at(-1)?.id).toBe(saved.id);
			expect(all.at(-1)?.image).toBe('/uploads/2026/12/a.webp');

			await works.setWorksStatus([saved.id], 'draft');
			expect((await works.getPublicWorks()).some((w) => w.id === saved.id)).toBe(false);

			// 表示順を小さくすると先頭に来る
			const edited = await works.saveWork({ ...valid, order: '1', industry: '物流', title: 'テスト実績', image: '' }, saved.id);
			expect(edited.ok).toBe(true);
			expect((await works.listWorks())[0].id).toBe(saved.id);

			expect(await works.deleteWorks([saved.id])).toBe(1);
			expect((await works.listWorks()).length).toBe(before.length);
		} finally {
			vi.unstubAllEnvs();
			await rm(dir, { recursive: true, force: true });
		}
	});
});
