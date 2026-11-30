import { describe, expect, test } from 'vitest';
import { isInternalHref, validateTour } from './validate';

const tour = () => ({
	version: 1,
	slug: 'sample',
	title: 'サンプル',
	viewport: { width: 1440, height: 900 },
	steps: [{ id: 'a', image: '01.webp', target: { x: 1, y: 2, width: 3, height: 4 }, body: '一', action: 'click' }],
	outro: { heading: '以上', body: '相談', ctas: [{ label: '相談する', href: '/contact?type=ai-for-construction' }] },
});

describe('validateTour', () => {
	test('正しいツアーは通る', () => {
		expect(validateTour(tour()).slug).toBe('sample');
	});

	test('version が 1・2 以外なら拒否', () => {
		expect(() => validateTour({ ...tour(), version: 3 })).toThrow();
	});

	test('ステップが空なら拒否', () => {
		expect(() => validateTour({ ...tour(), steps: [] })).toThrow();
	});

	test('画像の名前は 2 桁の数字.webp だけ', () => {
		const t = tour();
		t.steps[0]!.image = '../x.webp';
		expect(() => validateTour(t)).toThrow();
	});

	test('最後のボタンの行き先はサイト内だけ', () => {
		for (const href of ['https://example.com', '//example.com', 'javascript:alert(1)', '/\\evil.example', '/\t/evil.example']) {
			const t = tour();
			t.outro.ctas[0]!.href = href;
			expect(() => validateTour(t)).toThrow('サイト内');
		}
	});

	test('オブジェクトでなければ拒否', () => {
		expect(() => validateTour(null)).toThrow();
	});
});

/** v2 の項目を全部入れたツアー (ステップ 3 つ) */
const tour2 = () => ({
	version: 2,
	slug: 'sample',
	title: 'サンプル',
	viewport: { width: 1440, height: 900 },
	intro: { heading: 'はじめに', body: '説明', problems: ['図面から手で拾っている', '数え直している'] },
	steps: [
		{ id: 'a', image: '01.webp', target: null, body: '一', action: 'click', working: { label: 'AI が読み取っています…', ms: 1500 } as { label: string; ms: number } | undefined, clip: undefined as string | undefined },
		{ id: 'b', image: '02.webp', target: null, body: '二', action: 'click', working: undefined as { label: string; ms: number } | undefined, clip: '02.mp4' as string | undefined },
		{ id: 'c', image: '03.webp', target: null, body: '三', action: 'look', working: undefined as { label: string; ms: number } | undefined, clip: undefined as string | undefined },
	],
	outro: {
		heading: '以上',
		body: '相談',
		ctas: [{ label: '相談する', href: '/contact' }],
		results: [{ label: '読み取り', before: '手で拾う', after: 'AI が下書き' }] as unknown[],
		alsoFor: ['設備図の拾い出し', '見積書の突き合わせ'] as unknown[],
	},
});

describe('validateTour (v2)', () => {
	test('v2 の項目を全部入れたツアーは通る', () => {
		const t = validateTour(tour2());
		expect(t.version).toBe(2);
		expect(t.steps[1]!.clip).toBe('02.mp4');
		expect(t.outro.alsoFor).toHaveLength(2);
	});

	test('v1 のツアーは今どおり通る', () => {
		expect(validateTour(tour()).version).toBe(1);
	});

	test('v1 に v2 の項目があれば拒否', () => {
		expect(() => validateTour({ ...tour(), intro: { heading: 'h', body: 'b', problems: ['x'] } })).toThrow();
		const t = tour() as Record<string, unknown> & ReturnType<typeof tour>;
		(t.steps[0] as Record<string, unknown>).working = { label: 'x', ms: 1000 };
		expect(() => validateTour(t)).toThrow();
	});

	test('上限を超えたら拒否', () => {
		const cases: ((t: ReturnType<typeof tour2>) => void)[] = [
			(t) => { t.intro.problems = ['a', 'b', 'c', 'd', 'e']; },
			(t) => { t.intro.problems = ['あ'.repeat(41)]; },
			(t) => { t.outro.results = [1, 2, 3, 4].map(() => ({ label: 'a', before: 'b', after: 'c' })); },
			(t) => { t.outro.results = [{ label: 'a', before: 'あ'.repeat(21), after: 'c' }]; },
			(t) => { t.outro.alsoFor = ['a', 'b', 'c', 'd', 'e']; },
			(t) => { t.outro.alsoFor = ['あ'.repeat(31)]; },
			(t) => { t.steps[0]!.working = { label: 'あ'.repeat(31), ms: 1500 }; },
			(t) => { t.steps[0]!.working = { label: 'a', ms: 499 }; },
			(t) => { t.steps[0]!.working = { label: 'a', ms: 3001 }; },
		];
		for (const edit of cases) {
			const t = tour2();
			edit(t);
			expect(() => validateTour(t)).toThrow();
		}
	});

	test('上限ちょうどは通る', () => {
		const t = tour2();
		t.intro.problems = ['あ'.repeat(40), 'b', 'c', 'd'];
		t.outro.alsoFor = ['あ'.repeat(30)];
		t.steps[0]!.working = { label: 'あ'.repeat(30), ms: 3000 };
		expect(() => validateTour(t)).not.toThrow();
	});

	test('clip の名前はそのステップの画像と同じ番号の NN.mp4 だけ', () => {
		for (const clip of ['03.mp4', '../x.mp4', '02.webm']) {
			const t = tour2();
			t.steps[1]!.clip = clip;
			expect(() => validateTour(t)).toThrow();
		}
	});

	test('最後のステップに clip は置けない', () => {
		const t = tour2();
		t.steps[2]!.clip = '03.mp4';
		expect(() => validateTour(t)).toThrow();
	});

	test('同じステップに working と clip は置けない', () => {
		const t = tour2();
		t.steps[1]!.working = { label: 'a', ms: 1000 };
		expect(() => validateTour(t)).toThrow();
	});

	test('文字列でない項目は拒否', () => {
		const a = tour2();
		(a.intro as Record<string, unknown>).problems = [1];
		expect(() => validateTour(a)).toThrow();
		const b = tour2();
		b.outro.results = [{ label: 'a' }];
		expect(() => validateTour(b)).toThrow();
	});
});

describe('isInternalHref', () => {
	test('/ で始まり // で始まらないものだけ', () => {
		expect(isInternalHref('/contact')).toBe(true);
		expect(isInternalHref('//evil.example')).toBe(false);
		expect(isInternalHref('https://example.com')).toBe(false);
		expect(isInternalHref('contact')).toBe(false);
		// ブラウザは \\ を / と読み、タブや改行を捨てるので、外部サイトへの抜け道になる
		expect(isInternalHref('/\\evil.example')).toBe(false);
		expect(isInternalHref('/\t/evil.example')).toBe(false);
		expect(isInternalHref('/contact?type=ai-for-construction')).toBe(true);
	});
});
