import type { APIRoute } from 'astro';
import { createInquiry, notifyInquiry, parseContactForm } from '../../lib/cms/inquiries';
import { resolveLpOrigin } from '../../config/lp-pages';
import { isCrossSite } from '../../lib/origin';

export const prerender = false;

/** 同じ人からの連続送信を防ぐ（10分あたり5件まで）。サーバーを再起動するとリセットされる。 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 5;
const hits = new Map<string, number[]>();

function isLimited(key: string): boolean {
	const now = Date.now();
	const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
	if (recent.length >= MAX_HITS) {
		hits.set(key, recent);
		return true;
	}
	recent.push(now);
	hits.set(key, recent);
	if (hits.size > 5000) {
		for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
	}
	return false;
}

/** 送信結果を、ページ上部ではなく「お問い合わせ」のセクションに表示するページ */
const LP_ANCHOR_PAGES = new Set(['/', '/ai-for-training', '/ai-for-consulting', '/ai-development']);

/** JavaScript なしで送ったとき、結果を表示するページ（許可したものだけ） */
const RETURN_PAGES = new Set(['/contact', '/ai-for-manufacturing/download', '/ai-for-training', '/ai-for-consulting', '/ai-development']);

export const POST: APIRoute = async ({ request, url, clientAddress, redirect }) => {
	let back = '/';
	/** LP から来たときは、結果の表示でも元の LP に戻れるように ?from=&at= を引き継ぐ */
	let carry = '';
	const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
	const done = (ok: boolean, status: number, body: Record<string, unknown> = {}) =>
		wantsJson ? Response.json({ ok, ...body }, { status, headers: { 'Cache-Control': 'no-store' } }) : redirect(`${back}?contact=${ok ? 'sent' : 'error'}${carry}${back === '/' || LP_ANCHOR_PAGES.has(back) ? '#contact' : ''}`, 303);

	if (isCrossSite(request, url)) return new Response('Forbidden', { status: 403 });

	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		return done(false, 400, { message: '送信内容を読み取れませんでした。' });
	}

	const returnTo = String(form.get('returnTo') ?? '');
	if (RETURN_PAGES.has(returnTo)) back = returnTo;
	const origin = resolveLpOrigin(new URLSearchParams({ from: String(form.get('from') ?? ''), at: String(form.get('at') ?? '') }));
	if (origin) carry = `&from=${encodeURIComponent(origin.path)}${origin.at ? `&at=${encodeURIComponent(origin.at)}` : ''}`;

	// 自動投稿ボット対策：人には見えない欄が埋まっていたら、成功したように見せて捨てる
	if (String(form.get('website') ?? '') !== '') return done(true, 200);

	let ip = 'unknown';
	try {
		ip = clientAddress;
	} catch {
		// 取得できない環境ではまとめて扱う
	}
	if (isLimited(ip)) {
		return done(false, 429, { message: '短時間に何度も送信されました。しばらくしてからもう一度お試しください。' });
	}

	const result = await createInquiry(parseContactForm(form));
	if (!result.ok) return done(false, 422, { errors: result.errors });

	await notifyInquiry(result.inquiry);
	return done(true, 200);
};
