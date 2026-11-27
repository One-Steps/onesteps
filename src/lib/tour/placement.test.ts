import { describe, expect, test } from 'vitest';
import { placeBubble } from './placement';

const frame = { width: 1440, height: 900 };
const bubble = { width: 320, height: 120 };

describe('placeBubble', () => {
	test('下に収まれば下 (要素の下端 + 12px)', () => {
		const p = placeBubble({ x: 600, y: 100, width: 100, height: 40 }, bubble, frame);
		expect(p.side).toBe('bottom');
		expect(p.y).toBe(152);
	});

	test('下に収まらなければ上', () => {
		const p = placeBubble({ x: 600, y: 820, width: 100, height: 40 }, bubble, frame);
		expect(p.side).toBe('top');
		expect(p.y).toBe(820 - 12 - 120);
	});

	test('上下とも収まらなければ右', () => {
		const p = placeBubble({ x: 100, y: 50, width: 200, height: 800 }, bubble, frame);
		expect(p.side).toBe('right');
		expect(p.x).toBe(312);
	});

	test('狭い画面で右端の要素でも、吹き出しははみ出さない', () => {
		const small = { width: 390, height: 600 };
		const p = placeBubble({ x: 360, y: 300, width: 30, height: 20 }, { width: 300, height: 120 }, small);
		expect(p.x).toBeGreaterThanOrEqual(0);
		expect(p.x).toBeLessThanOrEqual(90);
		expect(p.y).toBeGreaterThanOrEqual(0);
		expect(p.y).toBeLessThanOrEqual(480);
	});

	test('どの側にも収まらなければ、上下で空きが大きい側に置き、画面内に収める', () => {
		const p = placeBubble({ x: 0, y: 100, width: 1440, height: 700 }, bubble, frame);
		expect(['top', 'bottom']).toContain(p.side);
		expect(p.y).toBeGreaterThanOrEqual(0);
		expect(p.y + bubble.height).toBeLessThanOrEqual(frame.height);
	});

	test('吹き出しが画面より大きければ左上 0', () => {
		const p = placeBubble({ x: 10, y: 10, width: 10, height: 10 }, { width: 500, height: 100 }, { width: 300, height: 600 });
		expect(p.x).toBe(0);
	});

	test('指す要素が無ければ中央', () => {
		const p = placeBubble(null, bubble, frame);
		expect(p.side).toBe('center');
		expect(p.x).toBe((1440 - 320) / 2);
		expect(p.y).toBe((900 - 120) / 2);
	});
});
