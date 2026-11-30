import type { TourJson } from '../lib/tour/types';
import { validateTour } from '../lib/tour/validate';

/**
 * デモギャラリーに並べるデモ。ツアー (src/tours/<slug>.json と public/tours/<slug>/) を取り込んだものだけ載せる。
 * ツアーの取り込みは `npm run tour:import -- <デモ側の tour/out/<slug>>`
 */
export type Demo = {
	slug: string;
	title: string;
	/** カードとページ冒頭の一行説明 */
	summary: string;
	/** 業種タグ (ギャラリーの絞り込みに使う) */
	tags: string[];
	/** カードの画像 (public 配下のパス) */
	thumbnail: string;
	/** ページ下の「相談する」で選んだ状態にするお問い合わせ内容 (contact.ts の inquiryTypes の value) */
	inquiryType: string;
	/** 資料ダウンロードの行き先。無ければ出さない */
	documentHref?: string;
};

export const demos: Demo[] = [
	{
		slug: 'floor-heating-planner',
		title: '図面から床暖房の割付と概算見積り',
		summary: '図面 PDF から部屋を読み取り、人が範囲を確かめ、マットの割付と部材・金額までを決まったルールで計算します。',
		tags: ['建設・設備'],
		thumbnail: '/tours/floor-heating-planner/06.webp',
		inquiryType: 'ai-for-construction',
	},
	{
		slug: 'large-tile-layout',
		title: '展開図から大判タイルの割付と数量',
		summary: '展開図 PDF からタイルを張る壁と開口を読み取り、人が確かめて直したうえで、割付・数量・加工寸法と 3D の完成イメージまでを出します。',
		tags: ['建設・設備'],
		thumbnail: '/tours/large-tile-layout/09.webp',
		inquiryType: 'ai-for-construction',
	},
	{
		slug: 'procurement-agent',
		title: '仕入先とのやり取りを進める調達エージェント',
		summary: '納期の確認メールから返信の読み取り、納期の更新、生産計画の組み直しまでを AI が段取りし、人は例外だけを承認します。',
		tags: ['製造業'],
		thumbnail: '/tours/procurement-agent/06.webp',
		inquiryType: 'ai-for-manufacturing',
	},
];

const tours = import.meta.glob<TourJson>('../tours/*.json', { eager: true, import: 'default' });

/** 取り込んだツアーを読み、形式を確かめて返す */
export function getTour(slug: string): TourJson {
	const data = tours[`../tours/${slug}.json`];
	if (!data) throw new Error(`ツアーが取り込まれていません: src/tours/${slug}.json`);
	return validateTour(data);
}
