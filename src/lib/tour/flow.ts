/**
 * ツアーの進み方 (押す・次へ・戻る・処理中の演出・つなぎの動画)。画面に触らない純粋な制御で、再生部品はこれの状態を映すだけ
 */
import type { TourJson, TourStep } from './types';

export type Transition = { kind: 'working'; label: string; ms: number } | { kind: 'clip'; src: string };
/** index: -1 = はじめに、0..total-1 = ステップ、total = おわりに */
export type View = { index: number; transition: Transition | null };

/** 動きを減らす設定のときの処理中の演出の長さ */
export const REDUCED_WORKING_MS = 400;
/** 動画が終わらない (読み込めない・止められた) ときに、この時間で次へ進む */
export const CLIP_TIMEOUT_MS = 10000;

/** 枠を押して進めるステップか */
export function isPressable(step: TourStep): boolean {
	return (step.action === 'click' || step.action === 'input') && step.target !== null;
}

/** ステップ index から次へ進むときに挟むもの。無ければ null */
export function transitionAfter(tour: TourJson, index: number, reducedMotion: boolean): Transition | null {
	const step = tour.steps[index];
	if (!step || index < 0) return null;
	if (step.working) return { kind: 'working', label: step.working.label, ms: reducedMotion ? REDUCED_WORKING_MS : step.working.ms };
	if (step.clip && !reducedMotion) return { kind: 'clip', src: `/tours/${tour.slug}/${step.clip}` };
	return null;
}

/**
 * 画面が変わったあとにフォーカスを置く場所。押したボタンが隠れるとフォーカスがページの先頭に落ちるので、再生部品がここへ戻す。
 * working の途中は置く場所が無い (null)。終わったときに改めて置く
 */
export function focusTarget(tour: TourJson, view: View): 'hit' | 'next' | 'skip' | 'start' | 'outro' | null {
	if (view.transition) return view.transition.kind === 'clip' ? 'skip' : null;
	if (view.index < 0) return 'start';
	const step = tour.steps[view.index];
	if (!step) return 'outro';
	return isPressable(step) ? 'hit' : 'next';
}

export type Controller = {
	view(): View;
	next(): void;
	prev(): void;
	goTo(index: number): void;
	/**
	 * 再生部品が動画の終わり (または再生の失敗) で呼ぶ。
	 * src を渡すと、その動画を流している途中のときだけ進む (前に流した動画のイベントが遅れて届いても、別の演出を切らない)
	 */
	finishTransition(src?: string): void;
};

export function createController(
	tour: TourJson,
	opts: {
		start: number;
		hasIntro: boolean;
		reducedMotion: () => boolean;
		onChange: (v: View) => void;
		/** fn を ms 後に呼ぶ。戻り値は取り消し */
		schedule: (fn: () => void, ms: number) => () => void;
	},
): Controller {
	const total = tour.steps.length;
	const min = opts.hasIntro ? -1 : 0;
	const clamp = (i: number) => Math.max(min, Math.min(i, total));
	let view: View = { index: clamp(opts.start), transition: null };
	let cancel: (() => void) | null = null;

	const set = (v: View) => {
		cancel?.();
		cancel = null;
		view = v;
		opts.onChange(view);
	};
	const advance = () => set({ index: clamp(view.index + 1), transition: null });

	return {
		view: () => view,
		next() {
			if (view.transition) return advance();
			const t = transitionAfter(tour, view.index, opts.reducedMotion());
			if (!t) {
				if (view.index < total) advance();
				return;
			}
			set({ index: view.index, transition: t });
			cancel = opts.schedule(advance, t.kind === 'working' ? t.ms : CLIP_TIMEOUT_MS);
		},
		prev() {
			if (view.transition) return set({ index: view.index, transition: null });
			if (view.index > min) set({ index: view.index - 1, transition: null });
		},
		goTo(index) {
			set({ index: clamp(index), transition: null });
		},
		finishTransition(src) {
			const t = view.transition;
			if (!t) return;
			if (src !== undefined && (t.kind !== 'clip' || t.src !== src)) return;
			advance();
		},
	};
}
