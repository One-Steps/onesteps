import { employeeSizes, inquiryTypes } from '../../config/contact';
import { validateContact, type ContactErrors, type ContactInput } from '../contact';
import { env } from './env';
import { FILES } from './paths';
import { mutateJson, readJson } from './store';
import { randomId } from './validators';

export type InquiryStatus = 'new' | 'inprogress' | 'done';

export interface Inquiry extends ContactInput {
	id: string;
	status: InquiryStatus;
	/** 画面に出す名前（選択肢が将来変わっても、受付時の表記を残す） */
	typeLabel: string;
	employeesLabel: string;
	/** 社内メモ（サイトには出ない） */
	memo: string;
	createdAt: string;
	updatedAt: string;
}

export const STATUS_LABEL: Record<InquiryStatus, string> = {
	new: '未対応',
	inprogress: '対応中',
	done: '完了',
};

/** 保存する件数の上限（いたずらでファイルが膨らまないように） */
const MAX_STORED = 5000;

/** 新しい順 */
export async function listInquiries(): Promise<Inquiry[]> {
	const items = await readJson<Inquiry[]>(FILES.inquiries, () => []);
	return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getInquiry(id: string): Promise<Inquiry | undefined> {
	return (await listInquiries()).find((i) => i.id === id);
}

export async function countNewInquiries(): Promise<number> {
	return (await readJson<Inquiry[]>(FILES.inquiries, () => [])).filter((i) => i.status === 'new').length;
}

export function parseContactForm(form: FormData): ContactInput {
	const get = (name: string) => {
		const v = form.get(name);
		return typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : '';
	};
	return {
		lastName: get('lastName'),
		firstName: get('firstName'),
		email: get('email'),
		phone: get('phone'),
		company: get('company'),
		department: get('department'),
		employees: get('employees'),
		type: get('type'),
		message: get('message'),
	};
}

export type CreateResult = { ok: true; inquiry: Inquiry } | { ok: false; errors: ContactErrors };

/** 入力を確認して保存する。 */
export async function createInquiry(input: ContactInput): Promise<CreateResult> {
	const errors = validateContact(input);
	const size = employeeSizes.find((o) => o.value === input.employees);
	const type = inquiryTypes.find((o) => o.value === input.type);
	if (input.employees && !size) errors.employees = '従業員数を選択してください。';
	if (input.type && !type) errors.type = 'お問い合わせ内容を選択してください。';
	if (Object.keys(errors).length > 0 || !size || !type) return { ok: false, errors };

	const now = new Date().toISOString();
	const inquiry: Inquiry = {
		...input,
		id: randomId(10),
		status: 'new',
		typeLabel: type.label,
		employeesLabel: size.label,
		memo: '',
		createdAt: now,
		updatedAt: now,
	};
	await mutateJson<Inquiry[]>(FILES.inquiries, () => [], (current) => ({
		next: [inquiry, ...current].slice(0, MAX_STORED),
		result: undefined,
	}));
	return { ok: true, inquiry };
}

export async function updateInquiry(id: string, patch: { status?: string; memo?: string }): Promise<boolean> {
	return mutateJson<Inquiry[], boolean>(FILES.inquiries, () => [], (current) => {
		const target = current.find((i) => i.id === id);
		if (!target) return { next: current, result: false };
		if (patch.status && Object.hasOwn(STATUS_LABEL, patch.status)) target.status = patch.status as InquiryStatus;
		if (typeof patch.memo === 'string') target.memo = patch.memo.slice(0, 2000);
		target.updatedAt = new Date().toISOString();
		return { next: current, result: true };
	});
}

export async function deleteInquiries(ids: string[]): Promise<number> {
	const set = new Set(ids);
	return mutateJson<Inquiry[], number>(FILES.inquiries, () => [], (current) => {
		const next = current.filter((i) => !set.has(i.id));
		return { next, result: current.length - next.length };
	});
}

/** 受付日時を日本時間で表示する（例：2026/11/25 16:30）。 */
export function formatDateTime(iso: string): string {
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

/**
 * 受付をメールでも知らせる（任意）。
 * 環境変数 RESEND_API_KEY・CONTACT_TO_EMAIL・CONTACT_FROM_EMAIL が揃っているときだけ送る。
 * 失敗しても、受付自体は成功として扱う。
 */
export async function notifyInquiry(inquiry: Inquiry): Promise<void> {
	const key = env('RESEND_API_KEY');
	const to = env('CONTACT_TO_EMAIL');
	const from = env('CONTACT_FROM_EMAIL');
	if (!key || !to || !from) return;

	const text = [
		'お問い合わせフォームから新しい問い合わせがありました。',
		'',
		`受付日時：${formatDateTime(inquiry.createdAt)}`,
		`お名前：${inquiry.lastName} ${inquiry.firstName}`,
		`メールアドレス：${inquiry.email}`,
		`電話番号：${inquiry.phone}`,
		`会社名：${inquiry.company}`,
		`部署名：${inquiry.department}`,
		`従業員数：${inquiry.employeesLabel}`,
		`お問い合わせ内容：${inquiry.typeLabel}`,
		'',
		'【ご相談内容の詳細】',
		inquiry.message || '（記入なし）',
	].join('\n');

	try {
		await fetch('https://api.resend.com/emails', {
			method: 'POST',
			headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				from,
				to: to.split(',').map((s) => s.trim()).filter(Boolean),
				reply_to: inquiry.email,
				subject: `【お問い合わせ】${inquiry.company} ${inquiry.lastName} ${inquiry.firstName} 様（${inquiry.typeLabel}）`,
				text,
			}),
			signal: AbortSignal.timeout(8000),
		});
	} catch {
		// メールが送れなくても、管理画面には残っているので問題なし
	}
}
