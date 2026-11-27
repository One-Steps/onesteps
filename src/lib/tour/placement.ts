import type { Rect } from './types';

export type Size = { width: number; height: number };
export type Side = 'bottom' | 'top' | 'right' | 'left' | 'center';

const clamp = (v: number, max: number) => Math.max(0, Math.min(v, Math.max(0, max)));

/**
 * 吹き出しの置き場所を決める。座標はすべて frame (表示中の画像) 基準の px。
 * 下 → 上 → 右 → 左の順に、吹き出しが frame に収まる最初の側を選ぶ。どこにも収まらなければ上下で空きが大きい側。
 * どの場合も吹き出しが frame からはみ出さないように寄せる
 */
export function placeBubble(target: Rect | null, bubble: Size, frame: Size, gap = 12): { side: Side; x: number; y: number } {
	const maxX = frame.width - bubble.width;
	const maxY = frame.height - bubble.height;
	if (!target) return { side: 'center', x: clamp(maxX / 2, maxX), y: clamp(maxY / 2, maxY) };

	const cx = clamp(target.x + target.width / 2 - bubble.width / 2, maxX);
	const cy = clamp(target.y + target.height / 2 - bubble.height / 2, maxY);
	const below = target.y + target.height + gap;
	const above = target.y - gap - bubble.height;
	const right = target.x + target.width + gap;
	const left = target.x - gap - bubble.width;

	if (below + bubble.height <= frame.height) return { side: 'bottom', x: cx, y: below };
	if (above >= 0) return { side: 'top', x: cx, y: above };
	if (right + bubble.width <= frame.width) return { side: 'right', x: right, y: cy };
	if (left >= 0) return { side: 'left', x: left, y: cy };

	const spaceBelow = frame.height - (target.y + target.height);
	return spaceBelow >= target.y
		? { side: 'bottom', x: cx, y: clamp(below, maxY) }
		: { side: 'top', x: cx, y: clamp(above, maxY) };
}
