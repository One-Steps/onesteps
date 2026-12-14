import { describe, expect, it, vi } from 'vitest';
import { buildInquiryMail, inquiryCategory } from './inquiry-mail';
import type { Inquiry } from './inquiries';

const base: Inquiry = {
	id: 'abc123',
	status: 'new',
	lastName: '田中',
	firstName: '太郎',
	email: 'taro@example.com',
	phone: '03-1234-5678',
	company: '株式会社サンプル',
	department: '情報システム部',
	employees: '51-100',
	employeesLabel: '51〜100名',
	type: 'ai-development',
	typeLabel: 'One StepS オーダーメイドAI開発',
	message: '図面の読み取りAIを作りたいです。',
	memo: '',
	createdAt: '2026-12-14T03:30:00.000Z',
	updatedAt: '2026-12-14T03:30:00.000Z',
};

describe('inquiryCategory', () => {
	it('内容に応じて区分を付ける', () => {
		expect(inquiryCategory('ai-development')).toBe('開発のご相談');
		expect(inquiryCategory('document-training')).toBe('資料ダウンロード');
		expect(inquiryCategory('verification-manufacturing')).toBe('検証のご依頼');
		expect(inquiryCategory('partnership')).toBe('協業のご相談');
		expect(inquiryCategory('sellpro')).toBe('お問い合わせ');
	});
});

describe('buildInquiryMail', () => {
	it('件名に区分・会社・氏名・内容が入り、本文に全項目が入る（日本時間）', () => {
		const { subject, text } = buildInquiryMail(base);
		expect(subject).toBe('【開発のご相談】株式会社サンプル 田中 太郎 様（One StepS オーダーメイドAI開発）');
		for (const part of ['taro@example.com', '03-1234-5678', '情報システム部', '51〜100名', '図面の読み取りAIを作りたいです。', 'abc123']) {
			expect(text).toContain(part);
		}
		expect(text).toContain('2026/12/14 12:30');
	});

	it('資料ダウンロードは、その旨を本文の先頭で伝える', () => {
		const { subject, text } = buildInquiryMail({ ...base, type: 'document-manufacturing', typeLabel: '資料ダウンロード（製造業特化 AIソリューション）', message: '' });
		expect(subject.startsWith('【資料ダウンロード】')).toBe(true);
		expect(text.split('\n')[0]).toContain('資料ダウンロード');
		expect(text).toContain('（記入なし）');
	});

	it('件名に改行が混ざっても 1 行にする', () => {
		const { subject } = buildInquiryMail({ ...base, company: '株式会社\nBcc: x@example.com' });
		expect(subject).not.toMatch(/[\r\n]/);
	});
});

describe('notifyInquiry', () => {
	it('既定の 2 名に、お客様のアドレスを返信先にして送る', async () => {
		const { notifyInquiry } = await import('./inquiries');
		const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
		vi.stubGlobal('fetch', fetchMock);
		vi.stubEnv('RESEND_API_KEY', 'test-key');
		vi.stubEnv('CONTACT_TO_EMAIL', '');
		await notifyInquiry(base);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const body = JSON.parse(fetchMock.mock.calls[0][1].body);
		expect(body.to).toEqual(['ryota.tayama@onesteps.net', 'shiita.ishigaki@onesteps.net']);
		expect(body.reply_to).toBe('taro@example.com');
		expect(body.subject).toContain('【開発のご相談】');
		vi.unstubAllGlobals();
		vi.unstubAllEnvs();
	});

	it('CONTACT_TO_EMAIL があればそちらを使い、サーバーエラーは 1 回だけやり直す', async () => {
		const { notifyInquiry } = await import('./inquiries');
		const fetchMock = vi.fn().mockResolvedValue(new Response('err', { status: 503 }));
		vi.stubGlobal('fetch', fetchMock);
		vi.stubEnv('RESEND_API_KEY', 'test-key');
		vi.stubEnv('CONTACT_TO_EMAIL', 'a@example.com, b@example.com');
		vi.spyOn(console, 'error').mockImplementation(() => {});
		await notifyInquiry(base);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(JSON.parse(fetchMock.mock.calls[0][1].body).to).toEqual(['a@example.com', 'b@example.com']);
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		vi.unstubAllEnvs();
	});

	it('4xx（設定ミスなど）はやり直さず、受付は失敗にしない', async () => {
		const { notifyInquiry } = await import('./inquiries');
		const fetchMock = vi.fn().mockResolvedValue(new Response('domain not verified', { status: 403 }));
		vi.stubGlobal('fetch', fetchMock);
		vi.stubEnv('RESEND_API_KEY', 'test-key');
		vi.spyOn(console, 'error').mockImplementation(() => {});
		await expect(notifyInquiry(base)).resolves.toBeUndefined();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		vi.unstubAllEnvs();
	});
});
