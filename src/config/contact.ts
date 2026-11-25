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
	{ value: 'partnership', label: '協業・業務提携について' },
];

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
