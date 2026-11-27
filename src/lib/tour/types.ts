/**
 * ガイドツアーの形式 (tour.json, version 1)。
 * 正本はデモ側 (demo-floor-heating-planner の tour/src/format.ts)。ここはその写しなので、形式を変えるときは両方を直す
 */

export type Rect = { x: number; y: number; width: number; height: number };
/** 表示上のヒント。look は枠だけで、操作を促さない */
export type TourAction = 'click' | 'input' | 'look';
export type TourStep = { id: string; image: string; target: Rect | null; body: string; action: TourAction };
export type TourCta = { label: string; href: string };
export type TourJson = {
	version: 1;
	slug: string;
	title: string;
	/** 撮影した画面の大きさ (CSS px)。target の座標はこれが基準 */
	viewport: { width: number; height: number };
	steps: TourStep[];
	intro?: { heading: string; body: string };
	outro: { heading: string; body: string; ctas: TourCta[] };
};
