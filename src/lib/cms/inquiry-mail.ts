import { isDocumentType } from '../../config/contact';
import type { Inquiry } from './inquiries';

/** 受付日時を日本時間で表示する（例：2026/11/25 16:30）。 */
function formatJst(iso: string): string {
	const parts = new Intl.DateTimeFormat('ja-JP', {
		timeZone: 'Asia/Tokyo',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
	}).formatToParts(new Date(iso));
	const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
	return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}`;
}

/** 件名の頭に付ける区分。担当者がメール一覧だけで種類を見分けられるようにする。 */
export function inquiryCategory(type: string): string {
	if (isDocumentType(type)) return '資料ダウンロード';
	if (type === 'ai-development') return '開発のご相談';
	if (type === 'verification-manufacturing') return '検証のご依頼';
	if (type === 'partnership') return '協業のご相談';
	if (type === 'ai-consulting') return 'コンサルのご相談';
	if (type === 'ai-training') return '研修のご相談';
	return 'お問い合わせ';
}

/** 件名や本文に改行が混ざらないようにする（ヘッダーの書き換え対策）。 */
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

export interface InquiryMail {
	subject: string;
	text: string;
}

/** 担当者あての通知メールの件名と本文を作る。 */
export function buildInquiryMail(inquiry: Inquiry): InquiryMail {
	const category = inquiryCategory(inquiry.type);
	const subject = `【${category}】${oneLine(inquiry.company)} ${oneLine(inquiry.lastName)} ${oneLine(inquiry.firstName)} 様（${oneLine(inquiry.typeLabel)}）`;

	const lead = isDocumentType(inquiry.type)
		? '資料ダウンロードのお申し込みがありました。ご連絡の際は、資料の送付・ご案内をお願いします。'
		: 'お問い合わせフォームから、新しいご連絡がありました。';

	const text = [
		lead,
		'',
		`区分：${category}`,
		`お問い合わせ内容：${inquiry.typeLabel}`,
		`受付日時：${formatJst(inquiry.createdAt)}`,
		'',
		`お名前：${inquiry.lastName} ${inquiry.firstName}`,
		`会社名：${inquiry.company}`,
		`部署名：${inquiry.department}`,
		`従業員数：${inquiry.employeesLabel}`,
		`メールアドレス：${inquiry.email}`,
		`電話番号：${inquiry.phone}`,
		'',
		'【ご相談内容の詳細】',
		inquiry.message || '（記入なし）',
		'',
		'---',
		`受付番号：${inquiry.id}`,
		'このメールに返信すると、お客様のメールアドレスに届きます。',
		'対応状況は、管理画面の「お問い合わせ」で記録できます。',
	].join('\n');

	return { subject, text };
}
