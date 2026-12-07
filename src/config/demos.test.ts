import { describe, expect, test } from 'vitest';
import { inquiryTypes } from './contact';
import { demos, demosForSolution, getFlow, getTour, MANUFACTURING_SOLUTION_IDS } from './demos';
import { isInternalHref } from '../lib/tour/validate';

describe('demos', () => {
	test('お問い合わせの type は、フォームの選択肢にあるもの', () => {
		const values = inquiryTypes.map((t) => t.value);
		for (const d of demos) expect(values, d.slug).toContain(d.inquiryType);
	});

	test('slug が重複しない', () => {
		expect(new Set(demos.map((d) => d.slug)).size).toBe(demos.length);
	});

	test('資料の行き先はサイト内', () => {
		for (const d of demos) if (d.documentHref) expect(isInternalHref(d.documentHref), d.slug).toBe(true);
	});

	test('どのデモにも、取り込んだツアーがある', () => {
		for (const d of demos) expect(getTour(d.slug).slug).toBe(d.slug);
	});

	test('床暖房デモは建設・設備として見せる', () => {
		const d = demos.find((x) => x.slug === 'drawing-layout-estimate');
		expect(d).toMatchObject({ tags: ['建設・設備'], inquiryType: 'ai-for-manufacturing' });
		expect(d?.documentHref).toBeUndefined();
	});

	test('製造業LPのソリューションの id は、LP にあるものだけ', () => {
		for (const d of demos) for (const id of d.solutions ?? []) expect(MANUFACTURING_SOLUTION_IDS, d.slug).toContain(id);
	});

	test('ソリューションごとに、関係するデモを demos.ts の並び順で引ける', () => {
		expect(demosForSolution('drawing-agent').map((d) => d.slug)).toEqual(['drawing-layout-estimate', 'elevation-layout-quantity']);
		expect(demosForSolution('schedule-agent').map((d) => d.slug)).toEqual(['procurement-agent']);
		expect(demosForSolution('order-agent').map((d) => d.slug)).toEqual(['order-timing-forecast']);
		expect(demosForSolution('custom-development').map((d) => d.slug)).toEqual(['co-order-analysis', 'answer-and-improve']);
	});

	test('どのデモにも、正しい業務の流れ (3〜5 段階) がある', () => {
		for (const d of demos) {
			const flow = getFlow(d.slug);
			expect(flow?.length, d.slug).toBeGreaterThanOrEqual(3);
			expect(flow?.length, d.slug).toBeLessThanOrEqual(5);
		}
	});

	test('流れの定義が無いデモは null', () => {
		expect(getFlow('no-such')).toBeNull();
	});
});
