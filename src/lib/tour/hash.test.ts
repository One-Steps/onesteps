import { describe, expect, test } from 'vitest';
import { parseStepHash, stepHash } from './hash';

describe('parseStepHash', () => {
	test('#step-3 は 3 番目 (0 始まりで 2)', () => {
		expect(parseStepHash('#step-3', 9)).toBe(2);
		expect(parseStepHash('#step-9', 9)).toBe(8);
	});

	test('不正・範囲外は最初のステップ', () => {
		for (const h of ['#step-99', '#step-abc', '', '#step-0', '#step--1', '#step-1.5', '#other']) {
			expect(parseStepHash(h, 9), h).toBe(0);
		}
	});
});

describe('stepHash', () => {
	test('0 始まりの番号から #step-n を作る', () => {
		expect(stepHash(2)).toBe('#step-3');
	});
});
