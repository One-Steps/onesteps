import { describe, expect, test } from 'vitest';
import { flowHint, phaseIndexOf, phaseStarts, validatePhases, type FlowPhase } from './phases';
import type { TourJson } from './types';

const tour = (): TourJson => ({
	version: 2,
	slug: 'sample',
	title: 'サンプル',
	viewport: { width: 1440, height: 900 },
	steps: ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({ id, image: `0${i + 1}.webp`, target: null, body: id, action: 'look' as const })),
	outro: { heading: '以上', body: '相談', ctas: [] },
});

const phase = (from: string, extra: Partial<FlowPhase> = {}): FlowPhase => ({ label: `段階${from}`, role: 'ai', usually: '手でやっている', from, ...extra });
const phases = () => [phase('a'), phase('c', { role: 'human' }), phase('e', { role: 'ai-then-human' })];

describe('validatePhases', () => {
	test('正しい段階は通る', () => {
		expect(validatePhases(phases(), tour())).toHaveLength(3);
	});

	test('段階は 3〜5 個', () => {
		expect(() => validatePhases([phase('a'), phase('c')], tour())).toThrow();
		const six = [phase('a'), phase('b'), phase('c'), phase('d'), phase('e'), phase('e')];
		expect(() => validatePhases(six, tour())).toThrow();
	});

	test('最初の段階は 1 番目のステップから始まる', () => {
		expect(() => validatePhases([phase('b'), phase('c'), phase('e')], tour())).toThrow();
	});

	test('ツアーに無い id は拒否し、その id を示す', () => {
		expect(() => validatePhases([phase('a'), phase('zz'), phase('e')], tour())).toThrow('zz');
	});

	test('from が逆順・重複なら拒否', () => {
		expect(() => validatePhases([phase('a'), phase('e'), phase('c')], tour())).toThrow();
		expect(() => validatePhases([phase('a'), phase('c'), phase('c')], tour())).toThrow();
	});

	test('字数の上限 (名前 12 字・ふだんは 40 字)', () => {
		expect(() => validatePhases([phase('a', { label: 'あ'.repeat(13) }), phase('c'), phase('e')], tour())).toThrow();
		expect(() => validatePhases([phase('a', { usually: 'あ'.repeat(41) }), phase('c'), phase('e')], tour())).toThrow();
		expect(validatePhases([phase('a', { label: 'あ'.repeat(12), usually: 'あ'.repeat(40) }), phase('c'), phase('e')], tour())).toHaveLength(3);
	});
});

describe('phaseStarts / phaseIndexOf', () => {
	test('各段階の最初のステップ', () => {
		expect(phaseStarts(phases(), tour())).toEqual([0, 2, 4]);
	});

	test('ステップの属する段階。はじめに・おわりには -1', () => {
		const got = [-1, 0, 1, 2, 3, 4, 5].map((i) => phaseIndexOf(phases(), tour(), i));
		expect(got).toEqual([-1, 0, 0, 1, 1, 2, -1]);
	});
});

describe('flowHint', () => {
	test('はじめには、これから順に体験することを伝える', () => {
		expect(flowHint(4, 'intro')).toBe('この 4 つの段階を順に体験します。段階を押すと、そこから見られます。');
	});

	test('おわりには、見直せることを伝える (「体験します」と言わない)', () => {
		expect(flowHint(4, 'outro')).toBe('段階を押すと、そこから見直せます。');
	});
});
