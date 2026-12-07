import type { TourJson } from '../lib/tour/types';
import { validateTour } from '../lib/tour/validate';
import { validatePhases, type FlowPhase } from '../lib/tour/phases';
import { tourFlows } from './tour-flows';

/**
 * デモギャラリーに並べるデモ。ツアー (src/tours/<slug>.json と public/tours/<slug>/) を取り込んだものだけ載せる。
 * ツアーの取り込みは `npm run tour:import -- <デモ側の tour/out/<slug>>`
 */
export type Demo = {
	slug: string;
	title: string;
	/** カードとページ冒頭の一行説明 */
	summary: string;
	/**
	 * このサンプルで題材にした用途 (例: 床暖房)。見出しや説明には用途を出さず、詳細ページで小さく添えるだけにする
	 */
	sample?: string;
	/** 業種タグ (ギャラリーの絞り込みに使う) */
	tags: string[];
	/** カードの画像 (public 配下のパス) */
	thumbnail: string;
	/** ページ下の「相談する」で選んだ状態にするお問い合わせ内容 (contact.ts の inquiryTypes の value) */
	inquiryType: string;
	/** 資料ダウンロードの行き先。無ければ出さない */
	documentHref?: string;
	/**
	 * 製造業LP (ManufacturingSolution) のどのソリューションの実例か。そのソリューションの下に「関連するデモ」として出る。
	 * 当てはまらなければ省略してよい (トップページと製造業LPのデモ一覧、ヘッダーの「デモ」からは必ず見える)
	 */
	solutions?: ManufacturingSolutionId[];
};

/** 製造業LP のソリューションの id (src/components/ManufacturingSolution.astro の id と同じ) */
export const MANUFACTURING_SOLUTION_IDS = ['drawing-agent', 'schedule-agent', 'order-agent', 'custom-development'] as const;
export type ManufacturingSolutionId = (typeof MANUFACTURING_SOLUTION_IDS)[number];

export const demos: Demo[] = [
	{
		slug: 'drawing-layout-estimate',
		title: '図面を読み取り、割付と概算見積りまで',
		summary: '図面 PDF から部屋と範囲を読み取り、人が確かめたうえで、部材の割付・数量・金額までを決まったルールで計算します。',
		sample: '床暖房のマット割付',
		tags: ['建設・設備'],
		thumbnail: '/tours/drawing-layout-estimate/06.webp',
		inquiryType: 'ai-for-manufacturing',
		solutions: ['drawing-agent'],
	},
	{
		slug: 'elevation-layout-quantity',
		title: '展開図を読み取り、割付と数量・加工寸法まで',
		summary: '展開図 PDF から仕上げ材を張る壁と開口を読み取り、人が確かめて直したうえで、割付・数量・加工寸法と 3D の完成イメージまでを出します。',
		sample: '大判タイルの壁張り',
		tags: ['建設・設備'],
		thumbnail: '/tours/elevation-layout-quantity/10.webp',
		inquiryType: 'ai-for-manufacturing',
		solutions: ['drawing-agent'],
	},
	{
		slug: 'procurement-agent',
		title: '仕入先とのやり取りを進める調達エージェント',
		summary: '納期の確認メールから返信の読み取り、納期の更新、生産計画の組み直しまでを AI が段取りし、人は例外だけを承認します。',
		tags: ['製造業'],
		thumbnail: '/tours/procurement-agent/06.webp',
		inquiryType: 'ai-for-manufacturing',
		solutions: ['schedule-agent'],
	},
	{
		slug: 'order-timing-forecast',
		title: '納期遅れのクセを見込んで、発注期限と発注案まで',
		summary: '過去の発注と入庫の実績から仕入先ごとの遅れのクセを数え、いつまでに発注すればよいかを根拠つきで出します。AI が理由を書き添え、人が発注案を承認します。',
		sample: '産業機械の部品の調達',
		tags: ['製造業'],
		thumbnail: '/tours/order-timing-forecast/09.webp',
		inquiryType: 'ai-for-manufacturing',
		solutions: ['order-agent'],
	},
	{
		slug: 'co-order-analysis',
		title: '一緒に注文される品目を見つけ、セットの提案と在庫に生かす',
		summary: '過去の注文から一緒に注文されやすい品目の組を数え、AI が意味のある組の候補を理由つきで出します。人が根拠を確かめて決めた組から、セットの案と在庫の注意をまとめます。',
		sample: '保守・修理の部品の注文',
		tags: ['製造業'],
		thumbnail: '/tours/co-order-analysis/04.webp',
		inquiryType: 'ai-for-manufacturing',
		solutions: ['custom-development'],
	},
	{
		slug: 'answer-and-improve',
		title: '資料をもとに答え、運用しながら賢くなるチャットボット',
		summary: '社内の資料をもとに出典つきで答え、答えられなかった質問を AI がまとめて上げてくるので、QA を足すたびに答えられる範囲が広がります。',
		sample: '家電の製品サポート',
		tags: ['製造業'],
		thumbnail: '/tours/answer-and-improve/11.webp',
		inquiryType: 'ai-for-manufacturing',
		solutions: ['custom-development'],
	},
];

/** 製造業LP のソリューションに関係するデモ (demos の並び順) */
export function demosForSolution(id: ManufacturingSolutionId): Demo[] {
	return demos.filter((d) => d.solutions?.includes(id));
}

const tours = import.meta.glob<TourJson>('../tours/*.json', { eager: true, import: 'default' });

/** 取り込んだツアーを読み、形式を確かめて返す */
export function getTour(slug: string): TourJson {
	const data = tours[`../tours/${slug}.json`];
	if (!data) throw new Error(`ツアーが取り込まれていません: src/tours/${slug}.json`);
	return validateTour(data);
}

/** デモの業務の流れ (段階)。定義が無ければ null。ツアーと照らして確かめて返す */
export function getFlow(slug: string): FlowPhase[] | null {
	const phases = tourFlows[slug];
	return phases ? validatePhases(phases, getTour(slug)) : null;
}
