import { describe, expect, test } from 'vitest';
import { MAX_CLIP_BYTES, MAX_TOUR_BYTES, hasAudio, importProblems } from './import-tour-check.mjs';

const tour = (over = {}) => ({
	version: 2,
	slug: 'sample',
	steps: [
		{ id: 'a', image: '01.webp', clip: '01.mp4' },
		{ id: 'b', image: '02.webp' },
	],
	outro: { ctas: [{ label: '相談', href: '/contact' }] },
	...over,
});
const sizes = () => ({ '01.webp': 100, '02.webp': 100, '01.mp4': 1000 });

describe('importProblems', () => {
	test('正しい v2 と v1 は取り込める', () => {
		expect(importProblems(tour(), sizes())).toEqual([]);
		expect(importProblems(tour({ version: 1, steps: [{ id: 'a', image: '01.webp' }] }), sizes())).toEqual([]);
	});

	test('取り込めない理由を返す', () => {
		const cases = [
			[tour({ version: 3 }), sizes()],
			[tour(), { ...sizes(), '02.webp': undefined }],
			[tour(), { ...sizes(), '01.mp4': undefined }],
			[tour(), { ...sizes(), '01.mp4': MAX_CLIP_BYTES + 1 }],
			[tour(), { '01.webp': MAX_TOUR_BYTES - 1000, '02.webp': 1, '01.mp4': 1000 }],
			[tour({ steps: [{ id: 'a', image: '01.webp', clip: '../x.mp4' }, { id: 'b', image: '02.webp' }] }), sizes()],
			[tour({ steps: [{ id: 'a', image: '01.webp', clip: '02.mp4' }, { id: 'b', image: '02.webp' }] }), { ...sizes(), '02.mp4': 1 }],
			[tour({ outro: { ctas: [{ label: 'x', href: 'https://example.com' }] } }), sizes()],
			[tour({ slug: '../x' }), sizes()],
		];
		for (const [t, s] of cases) expect(importProblems(t, s).length).toBeGreaterThan(0);
	});
});

describe('hasAudio', () => {
	test('音声トラックの有無', () => {
		expect(hasAudio('{"streams":[{"codec_type":"video"}]}')).toBe(false);
		expect(hasAudio('{"streams":[{"codec_type":"video"},{"codec_type":"audio"}]}')).toBe(true);
	});
});
