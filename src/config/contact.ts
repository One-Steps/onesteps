import { services } from './services';

export interface Option {
	value: string;
	label: string;
}

/**
 * お問い合わせフォームの「お問い合わせ内容」の選択肢。
 * 5つの事業（services.ts と同じ）＋ 協業。
 */
export const inquiryTypes: Option[] = [
	...services.map((s) => ({ value: s.id, label: s.title })),
	{ value: 'verification-manufacturing', label: '貴社データでの検証のご依頼（製造業向け AIソリューション）' },
	{ value: 'partnership', label: '協業・業務提携について' },
	// 資料ダウンロードページ専用（お問い合わせフォームの選択肢には出さない）
	{ value: 'document-manufacturing', label: '資料ダウンロード（製造業特化 AIソリューション）' },
];

/** お問い合わせフォームのプルダウンに出す内容（グループ別）。 */
export const inquiryGroups: { label: string; options: Option[] }[] = [
	{ label: '事業について', options: inquiryTypes.filter((t) => services.some((s) => s.id === t.value)) },
	{ label: '製造業向け AIソリューション', options: inquiryTypes.filter((t) => t.value === 'verification-manufacturing') },
	{ label: '協業について', options: inquiryTypes.filter((t) => t.value === 'partnership') },
];

/** 製造業向け資料。ファイルを用意したら href に公開パスを入れる（例：'/docs/manufacturing.pdf'）。 */
export const manufacturingDocument = {
	title: '製造業特化 AIソリューション サービス資料',
	href: '' as string,
};

/** 「従業員数」の選択肢 */
export const employeeSizes: Option[] = [
	{ value: '1-10', label: '1〜10名' },
	{ value: '11-50', label: '11〜50名' },
	{ value: '51-100', label: '51〜100名' },
	{ value: '101-300', label: '101〜300名' },
	{ value: '301-1000', label: '301〜1,000名' },
	{ value: '1001-5000', label: '1,001〜5,000名' },
	{ value: '5001+', label: '5,001名以上' },
];
