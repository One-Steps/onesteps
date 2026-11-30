import { describe, expect, test } from 'vitest';
import { CLIP_TIMEOUT_MS, REDUCED_WORKING_MS, createController, focusTarget, isPressable, transitionAfter, type View } from './flow';
import type { TourJson, TourStep } from './types';

const step = (over: Partial<TourStep> = {}): TourStep => ({ id: 's', image: '01.webp', target: { x: 0, y: 0, width: 10, height: 10 }, body: '本文', action: 'click', ...over });

/** 0: working あり / 1: clip あり / 2: 何もなし */
const tour = (): TourJson => ({
	version: 2,
	slug: 'sample',
	title: 'サンプル',
	viewport: { width: 1440, height: 900 },
	steps: [
		step({ id: 'a', image: '01.webp', working: { label: 'AI が読み取っています…', ms: 1500 } }),
		step({ id: 'b', image: '02.webp', clip: '02.mp4' }),
		step({ id: 'c', image: '03.webp', action: 'look' }),
	],
	outro: { heading: '以上', body: '相談', ctas: [] },
});

/** 手で進める偽物のタイマー */
function fakeTimers() {
	let jobs: { fn: () => void; ms: number; live: boolean }[] = [];
	const schedule = (fn: () => void, ms: number) => {
		const job = { fn, ms, live: true };
		jobs.push(job);
		return () => { job.live = false; };
	};
	const runAll = () => {
		const now = jobs;
		jobs = [];
		for (const j of now) if (j.live) j.fn();
	};
	const pending = () => jobs.filter((j) => j.live).map((j) => j.ms);
	return { schedule, runAll, pending };
}

function setup(opts: { start?: number; hasIntro?: boolean; reduced?: boolean } = {}) {
	const timers = fakeTimers();
	const views: View[] = [];
	const c = createController(tour(), {
		start: opts.start ?? 0,
		hasIntro: opts.hasIntro ?? true,
		reducedMotion: () => opts.reduced ?? false,
		onChange: (v) => views.push(v),
		schedule: timers.schedule,
	});
	return { c, timers, views };
}

describe('isPressable', () => {
	test('click と input で target があれば押せる', () => {
		expect(isPressable(step({ action: 'click' }))).toBe(true);
		expect(isPressable(step({ action: 'input' }))).toBe(true);
	});
	test('look と、target の無い click は押せない', () => {
		expect(isPressable(step({ action: 'look' }))).toBe(false);
		expect(isPressable(step({ action: 'click', target: null }))).toBe(false);
	});
});

describe('transitionAfter', () => {
	test('working と clip を返す', () => {
		expect(transitionAfter(tour(), 0, false)).toEqual({ kind: 'working', label: 'AI が読み取っています…', ms: 1500 });
		expect(transitionAfter(tour(), 1, false)).toEqual({ kind: 'clip', src: '/tours/sample/02.mp4' });
		expect(transitionAfter(tour(), 2, false)).toBeNull();
	});
	test('動きを減らす設定では、演出を短くし、動画は挟まない', () => {
		expect(transitionAfter(tour(), 0, true)).toEqual({ kind: 'working', label: 'AI が読み取っています…', ms: REDUCED_WORKING_MS });
		expect(transitionAfter(tour(), 1, true)).toBeNull();
	});
	test('はじめにとおわりにからは何も挟まない', () => {
		expect(transitionAfter(tour(), -1, false)).toBeNull();
		expect(transitionAfter(tour(), 3, false)).toBeNull();
	});
});

describe('createController', () => {
	test('演出の途中で next を 2 回押しても 1 つしか進まない', () => {
		const { c, timers } = setup();
		c.next();
		expect(c.view()).toEqual({ index: 0, transition: { kind: 'working', label: 'AI が読み取っています…', ms: 1500 } });
		c.next();
		expect(c.view()).toEqual({ index: 1, transition: null });
		timers.runAll();
		expect(c.view().index).toBe(1);
	});

	test('演出は ms 後に自動で 1 つ進む', () => {
		const { c, timers } = setup();
		c.next();
		expect(timers.pending()).toEqual([1500]);
		timers.runAll();
		expect(c.view()).toEqual({ index: 1, transition: null });
	});

	test('動画は finishTransition で進み、来なければ CLIP_TIMEOUT_MS 後に進む', () => {
		const a = setup({ start: 1 });
		a.c.next();
		expect(a.c.view().transition).toEqual({ kind: 'clip', src: '/tours/sample/02.mp4' });
		a.c.finishTransition();
		expect(a.c.view()).toEqual({ index: 2, transition: null });
		a.timers.runAll();
		expect(a.c.view().index).toBe(2);

		const b = setup({ start: 1 });
		b.c.next();
		expect(b.timers.pending()).toEqual([CLIP_TIMEOUT_MS]);
		b.timers.runAll();
		expect(b.c.view()).toEqual({ index: 2, transition: null });
	});

	test('演出が無いときの finishTransition は何もしない', () => {
		const { c } = setup({ start: 2 });
		c.finishTransition();
		expect(c.view().index).toBe(2);
	});

	test('演出の途中で prev を押すとそのステップに留まる', () => {
		const { c, timers } = setup();
		c.next();
		c.prev();
		expect(c.view()).toEqual({ index: 0, transition: null });
		timers.runAll();
		expect(c.view().index).toBe(0);
	});

	test('prev は演出を挟まず、はじめにがあれば -1 まで戻る', () => {
		const a = setup({ start: 1 });
		a.c.prev();
		expect(a.c.view()).toEqual({ index: 0, transition: null });
		a.c.prev();
		a.c.prev();
		expect(a.c.view().index).toBe(-1);

		const b = setup({ start: 0, hasIntro: false });
		b.c.prev();
		expect(b.c.view().index).toBe(0);
	});

	test('おわりにより先へは進まない', () => {
		const { c } = setup({ start: 2 });
		c.next();
		expect(c.view().index).toBe(3);
		c.next();
		expect(c.view().index).toBe(3);
	});

	test('goTo は範囲に収め、演出を取り消す', () => {
		const { c, timers } = setup();
		c.next();
		c.goTo(99);
		expect(c.view()).toEqual({ index: 3, transition: null });
		timers.runAll();
		expect(c.view().index).toBe(3);
		c.goTo(-5);
		expect(c.view().index).toBe(-1);
	});

	test('状態が変わるたびに onChange を 1 回呼ぶ', () => {
		const { c, timers, views } = setup();
		c.next();
		timers.runAll();
		expect(views.map((v) => [v.index, v.transition?.kind ?? null])).toEqual([
			[0, 'working'],
			[1, null],
		]);
	});

	test('遅れて届いた別の動画の終わりでは進まない (finishTransition に動画を渡したとき)', () => {
		// ステップ 0 の working の途中に、前に流した動画の終わり (や読み込み失敗) が遅れて届いた
		const { c } = setup();
		c.next();
		c.finishTransition('/tours/sample/02.mp4');
		expect(c.view()).toEqual({ index: 0, transition: { kind: 'working', label: 'AI が読み取っています…', ms: 1500 } });

		// 今流している動画の終わりなら進む
		const b = setup({ start: 1 });
		b.c.next();
		b.c.finishTransition('/tours/sample/x.mp4');
		expect(b.c.view().index).toBe(1);
		b.c.finishTransition('/tours/sample/02.mp4');
		expect(b.c.view()).toEqual({ index: 2, transition: null });
	});
});


describe('focusTarget', () => {
	test('押せるステップは枠、ほかのステップは「次へ」、最初と最後はその画面のボタン', () => {
		const t = tour();
		expect(focusTarget(t, { index: 0, transition: null })).toBe('hit');
		expect(focusTarget(t, { index: 2, transition: null })).toBe('next');
		expect(focusTarget(t, { index: -1, transition: null })).toBe('start');
		expect(focusTarget(t, { index: 3, transition: null })).toBe('outro');
	});
	test('演出や動画の途中は「飛ばす」(動画) か、なし (演出)', () => {
		const t = tour();
		expect(focusTarget(t, { index: 1, transition: { kind: 'clip', src: '/tours/sample/02.mp4' } })).toBe('skip');
		expect(focusTarget(t, { index: 0, transition: { kind: 'working', label: 'a', ms: 1000 } })).toBeNull();
	});
});
