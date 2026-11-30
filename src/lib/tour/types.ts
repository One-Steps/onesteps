/**
 * ガイドツアーの形式 (tour.json, version 2。version 1 も読める)。
 * 正本はデモ側 (demo-floor-heating-planner の tour/src/format.ts。タイル割付・調達エージェントのデモも同じファイルを持つ)。
 * ここはその写しなので、形式を変えるときは全部を直す。取り込み前の確認 (scripts/import-tour-check.mjs) にも上限の写しがある
 */

export type Rect = { x: number; y: number; width: number; height: number };
/** 表示上のヒント。look は枠だけで、操作を促さない */
export type TourAction = 'click' | 'input' | 'look';
/** 押したあと、次の画面を出す前に見せる処理中の演出 */
export type TourWorking = { label: string; ms: number };
export type TourStep = {
	id: string;
	image: string;
	target: Rect | null;
	body: string;
	action: TourAction;
	/** v2: 押したあとの処理中の演出 */
	working?: TourWorking;
	/** v2: 押したあと、次の画面に移るまでのつなぎの動画 (NN.mp4。画像と同じ番号) */
	clip?: string;
};
export type TourCta = { label: string; href: string };
/** v2: このデモで変わったこと (数字は使わない) */
export type TourResult = { label: string; before: string; after: string };
export type TourJson = {
	version: 1 | 2;
	slug: string;
	title: string;
	/** 撮影した画面の大きさ (CSS px)。target の座標はこれが基準 */
	viewport: { width: number; height: number };
	steps: TourStep[];
	intro?: { heading: string; body: string; problems?: string[] };
	outro: { heading: string; body: string; ctas: TourCta[]; results?: TourResult[]; alsoFor?: string[] };
};

/** v2 の項目の件数と字数の上限 (字数はコードポイントで数える) */
export const TOUR_LIMITS = {
	problems: 4,
	problemChars: 40,
	results: 3,
	resultChars: 20,
	alsoFor: 4,
	alsoForChars: 30,
	workingChars: 30,
	workingMinMs: 500,
	workingMaxMs: 3000,
} as const;
