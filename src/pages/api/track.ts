import type { APIRoute } from 'astro';
import { isBot, normalizePath, recordHit } from '../../lib/cms/analytics';
import { isCrossSite } from '../../lib/origin';

export const prerender = false;

/** 同じ接続元からの送りすぎを止める（1分あたり120回まで）。サーバーを再起動するとリセットされる。 */
const WINDOW_MS = 60 * 1000;
const MAX_HITS = 120;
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

const noContent = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

/**
 * ページが表示されたことを受け取って、アクセス数に足す。
 * 本文は {"p": "/パス", "n": 最初のページか} の JSON（Content-Type は text/plain で届く）。
 * 数えないものは、理由を知らせずに 204 を返す。
 */
export const POST: APIRoute = async ({ request, url, clientAddress, locals }) => {
	if (isCrossSite(request, url)) return new Response('Forbidden', { status: 403 });

	// ログイン中の管理者と、ボットは数えない
	if (locals.isAdmin || isBot(request.headers.get('user-agent'))) return noContent();

	let ip = 'unknown';
	try {
		ip = clientAddress;
	} catch {
		// 取得できない環境ではまとめて扱う
	}
	if (isLimited(ip)) return noContent();

	let body: { p?: unknown; n?: unknown } | null;
	try {
		const text = await request.text();
		if (text.length > 1000) return noContent();
		body = JSON.parse(text);
	} catch {
		return noContent();
	}

	const pathname = normalizePath(body?.p);
	if (!pathname) return noContent();

	await recordHit(pathname, body?.n === true);
	return noContent();
};
