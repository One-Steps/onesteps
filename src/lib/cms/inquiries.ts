import { employeeSizes, employeesOptionalTypes, inquiryRecipients, inquirySender, inquiryTypes } from '../../config/contact';
import { validateContact, type ContactErrors, type ContactInput } from '../contact';
import { env } from './env';
import { buildInquiryMail } from './inquiry-mail';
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
	// AI研修のページだけにある追加の項目は、相談内容の先頭にまとめて残す
	const list = (name: string) =>
		form
			.getAll(name)
			.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
			.map((v) => v.trim().slice(0, 60))
			.slice(0, 12)
			.join('、');
	const extras = [
		['参加人数の目安', get('participants').slice(0, 60)],
		['ご利用中のAIツール', list('tools')],
		['ご関心', list('interests')],
	]
		.filter(([, value]) => value !== '')
		.map(([label, value]) => `【${label}】${value}`);
	const body = get('message');
	const message = extras.length > 0 ? [...extras, ...(body ? ['', body] : [])].join('\n') : body;

	return {
		lastName: get('lastName'),
		firstName: get('firstName'),
		email: get('email'),
		phone: get('phone'),
		company: get('company'),
		department: get('department'),
		employees: get('employees'),
		type: get('type'),
		message,
	};
}

export type CreateResult = { ok: true; inquiry: Inquiry } | { ok: false; errors: ContactErrors };

/** 入力を確認して保存する。 */
export async function createInquiry(input: ContactInput): Promise<CreateResult> {
	const employeesOptional = employeesOptionalTypes.includes(input.type);
	const errors = validateContact(input, { employeesOptional });
	const size = employeeSizes.find((o) => o.value === input.employees);
	const type = inquiryTypes.find((o) => o.value === input.type);
	if (input.employees && !size) errors.employees = '従業員数を選択してください。';
	if (input.type && !type) errors.type = 'お問い合わせ内容を選択してください。';
	if (Object.keys(errors).length > 0 || !type || (!size && !employeesOptional)) return { ok: false, errors };

	const now = new Date().toISOString();
	const inquiry: Inquiry = {
		...input,
		id: randomId(10),
		status: 'new',
		typeLabel: type.label,
		employeesLabel: size?.label ?? '（未入力）',
		memo: '',
		createdAt: now,
		updatedAt: now,
	};
	try {
		await mutateJson<Inquiry[]>(FILES.inquiries, () => [], (current) => ({
			next: [inquiry, ...current].slice(0, MAX_STORED),
			result: undefined,
		}));
	} catch (error) {
		// 保存先に一時的な問題があっても、メール通知は送れるようにして問い合わせを取りこぼさない
		console.error('[inquiry] 保存に失敗しました（メール通知は続行します）', error);
	}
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

/** 通知メールの宛先。CONTACT_TO_EMAIL（カンマ区切り）があればそれを、なければ既定の担当者を使う。 */
export function inquiryRecipientList(): string[] {
	const fromEnv = (env('CONTACT_TO_EMAIL') ?? '')
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);
	return fromEnv.length > 0 ? fromEnv : inquiryRecipients;
}

/**
 * 受付をメールでも担当者に知らせる（Resend を使用）。
 * RESEND_API_KEY が未設定のときは送らない。送れなかった場合も、受付自体は成功として扱う
 * （内容は管理画面の「お問い合わせ」に残っている）。失敗はサーバーのログに出す。
 */
export async function notifyInquiry(inquiry: Inquiry): Promise<void> {
	const key = env('RESEND_API_KEY');
	if (!key) {
		console.warn(`[contact] RESEND_API_KEY が未設定のため、通知メールを送っていません（受付番号 ${inquiry.id}）。`);
		return;
	}

	const { subject, text } = buildInquiryMail(inquiry);
	const payload = JSON.stringify({
		from: env('CONTACT_FROM_EMAIL') || inquirySender,
		to: inquiryRecipientList(),
		reply_to: inquiry.email,
		subject,
		text,
	});

	// 一時的な失敗（通信エラー・5xx）は、1 回だけやり直す
	for (let attempt = 1; attempt <= 2; attempt++) {
		try {
			const res = await fetch('https://api.resend.com/emails', {
				method: 'POST',
				headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
				body: payload,
				signal: AbortSignal.timeout(6000),
			});
			if (res.ok) return;
			const detail = (await res.text().catch(() => '')).slice(0, 300);
			console.error(`[contact] 通知メールの送信に失敗しました（受付番号 ${inquiry.id}／HTTP ${res.status}）${detail}`);
			if (res.status < 500) return;
		} catch (error) {
			console.error(`[contact] 通知メールの送信でエラーが起きました（受付番号 ${inquiry.id}／${attempt} 回目）`, error);
		}
	}
}
