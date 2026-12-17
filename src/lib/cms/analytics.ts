import path from 'node:path';
import { DATA_DIR } from './paths';
import { mutateJson, readJson } from './store';
import { todayJst } from './types';

/**
 * サイト内のアクセス集計（自前）。
 *
 * - 公開ページが表示されるたびに、ブラウザが /api/track へ「どのページか」だけを知らせる。
 * - 保存するのは「日付 × ページのパス」ごとの閲覧数と訪問数だけ。IP・UA・Cookie・個人を特定できる情報は残さない。
 * - 訪問数は、ブラウザのタブを開いてから最初の1ページ目だけを数える（sessionStorage。Cookie は使わない）。
 * - 管理者（ログイン中）のアクセスとボットは数えない。
 * - 月ごとのファイル（analytics-YYYY-MM.json）に保存して、1ファイルが大きくなりすぎないようにする。
 */

/** [閲覧数, 訪問数] */
export type Counter = [views: number, sessions: number];

export interface MonthFile {
	/** 日付(YYYY-MM-DD, 日本時間) → パス → カウンター */
	days: Record<string, Record<string, Counter>>;
}

/** 1日に記録するパスの種類の上限（でたらめな URL を大量に送られても、ファイルが膨らまないように）。 */
export const MAX_PATHS_PER_DAY = 300;
/** 上限を超えたパスをまとめる名前。 */
export const OTHER_PATH = '(その他)';

const MAX_PATH_LENGTH = 200;
/** 記録しないパス（管理画面・API・配信ファイル）。 */
const EXCLUDED_PREFIXES = ['/kanri', '/api', '/uploads', '/_astro'];
const PATH_PATTERN = /^\/[A-Za-z0-9\-._~%/]*$/;

/** 送られてきたパスを、記録してよい形にそろえる。記録しないものは null。 */
export function normalizePath(raw: unknown): string | null {
	if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_PATH_LENGTH) return null;
	// 念のため ? や # 以降を落とす（クライアントは pathname だけを送る）
	let pathname = raw.split(/[?#]/)[0];
	if (!PATH_PATTERN.test(pathname)) return null;
	if (pathname.length > 1) pathname = pathname.replace(/\/+$/, '') || '/';
	if (pathname.includes('//')) return null;
	const lower = pathname.toLowerCase();
	if (EXCLUDED_PREFIXES.some((p) => lower === p || lower.startsWith(`${p}/`))) return null;
	// ファイル（画像・スクリプトなど）は数えない。ページだけを数える
	if (/\.[a-z0-9]{2,5}$/i.test(pathname) && !/\.html?$/i.test(pathname)) return null;
	return pathname;
}

const BOT_PATTERN = /bot|crawl|spider|slurp|headless|preview|facebookexternalhit|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|node-fetch|axios|go-http|java\//i;

/** ボットらしいアクセスか。UA が空のものもボットとして扱う。 */
export function isBot(userAgent: string | null | undefined): boolean {
	if (!userAgent) return true;
	return BOT_PATTERN.test(userAgent);
}

export const monthOf = (day: string): string => day.slice(0, 7);

/** パスのフォルダ名がファイル名になるので、ここで固定の形に作る。 */
function monthFile(month: string): string {
	return path.join(DATA_DIR, `analytics-${month}.json`);
}

/** 1回のアクセスを月データに足す（現在の値だけから次の値を作る。再実行されても安全）。 */
export function applyHits(current: MonthFile, hits: { day: string; path: string; counter: Counter }[]): MonthFile {
	const days: MonthFile['days'] = { ...current.days };
	for (const hit of hits) {
		const day = { ...(days[hit.day] ?? {}) };
		const key = hit.path in day || Object.keys(day).length < MAX_PATHS_PER_DAY ? hit.path : OTHER_PATH;
		const old = day[key] ?? [0, 0];
		day[key] = [old[0] + hit.counter[0], old[1] + hit.counter[1]];
		days[hit.day] = day;
	}
	return { days };
}

/* ------------------------------------------------------------------ 書き込み */

const pending = new Map<string, { day: string; path: string; counter: Counter }>();
let inflight: Promise<void> | null = null;

async function drain(): Promise<void> {
	while (pending.size > 0) {
		const batch = [...pending.values()];
		pending.clear();
		const byMonth = new Map<string, typeof batch>();
		for (const hit of batch) {
			const month = monthOf(hit.day);
			byMonth.set(month, [...(byMonth.get(month) ?? []), hit]);
		}
		for (const [month, hits] of byMonth) {
			try {
				await mutateJson<MonthFile>(monthFile(month), () => ({ days: {} }), (current) => ({
					next: applyHits(current, hits),
					result: undefined,
				}));
			} catch (error) {
				// 集計の失敗でサイトの表示を止めない。この回の分は諦める
				console.error('[analytics] 保存に失敗しました', error);
			}
		}
	}
}

/**
 * 1回のアクセスを記録する。
 * 同じサーバー内で同時に来たアクセスは1回の保存にまとめる（保存先への書き込み回数を減らすため）。
 */
export function recordHit(pathname: string, isNewSession: boolean, now = new Date()): Promise<void> {
	const day = todayJst(now);
	const key = `${day}\n${pathname}`;
	const existing = pending.get(key);
	if (existing) {
		existing.counter[0] += 1;
		if (isNewSession) existing.counter[1] += 1;
	} else {
		pending.set(key, { day, path: pathname, counter: [1, isNewSession ? 1 : 0] });
	}
	if (!inflight) {
		inflight = drain().finally(() => {
			inflight = null;
		});
	}
	return inflight;
}

/* ------------------------------------------------------------------ 集計（管理画面で使う） */

export interface DaySummary {
	day: string;
	views: number;
	sessions: number;
}

export interface PageSummary {
	path: string;
	views: number;
	sessions: number;
}

export interface Report {
	from: string;
	to: string;
	days: DaySummary[];
	pages: PageSummary[];
	totalViews: number;
	totalSessions: number;
}

/** YYYY-MM-DD に日数を足す（暦の計算だけなので、時刻の影響を受けない）。 */
export function addDays(day: string, delta: number): string {
	const [y, m, d] = day.split('-').map(Number);
	const date = new Date(Date.UTC(y, m - 1, d + delta));
	return date.toISOString().slice(0, 10);
}

/** from〜to（両端を含む）の集計。月データは読み込み済みのものを渡す。 */
export function summarize(months: MonthFile[], from: string, to: string): Report {
	const perDay = new Map<string, DaySummary>();
	for (let day = from; day <= to; day = addDays(day, 1)) perDay.set(day, { day, views: 0, sessions: 0 });

	const perPage = new Map<string, PageSummary>();
	for (const month of months) {
		for (const [day, pages] of Object.entries(month.days)) {
			const summary = perDay.get(day);
			if (!summary) continue;
			for (const [pagePath, [views, sessions]] of Object.entries(pages)) {
				summary.views += views;
				summary.sessions += sessions;
				const page = perPage.get(pagePath) ?? { path: pagePath, views: 0, sessions: 0 };
				page.views += views;
				page.sessions += sessions;
				perPage.set(pagePath, page);
			}
		}
	}

	const days = [...perDay.values()];
	return {
		from,
		to,
		days,
		pages: [...perPage.values()].sort((a, b) => b.views - a.views || a.path.localeCompare(b.path)),
		totalViews: days.reduce((sum, d) => sum + d.views, 0),
		totalSessions: days.reduce((sum, d) => sum + d.sessions, 0),
	};
}

/** 直近 `span` 日（今日を含む）のレポート。 */
export async function loadReport(span: number, now = new Date()): Promise<Report> {
	const to = todayJst(now);
	const from = addDays(to, -(span - 1));
	const months: string[] = [];
	for (let day = from; day <= to; day = addDays(day, 1)) {
		const month = monthOf(day);
		if (!months.includes(month)) months.push(month);
	}
	const files = await Promise.all(months.map((month) => readJson<MonthFile>(monthFile(month), () => ({ days: {} }))));
	return summarize(files, from, to);
}

/** 表示用にパスを読みやすくする（%E3... を日本語に戻す）。 */
export function displayPath(p: string): string {
	try {
		return decodeURIComponent(p);
	} catch {
		return p;
	}
}
