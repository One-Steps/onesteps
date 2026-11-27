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

	test('version が 1 でなければ拒否', () => {
		expect(() => validateTour({ ...tour(), version: 2 })).toThrow();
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
