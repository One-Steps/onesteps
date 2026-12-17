import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import { addDays, applyHits, isBot, loadReport, MAX_PATHS_PER_DAY, normalizePath, normalizeTourEvent, OTHER_PATH, recordEvent, recordHit, summarize, type MonthFile } from './analytics';
import { DATA_DIR } from './paths';

describe('normalizePath', () => {
	it('ページのパスはそのまま、末尾の / とクエリは落とす', () => {
		expect(normalizePath('/')).toBe('/');
		expect(normalizePath('/ai-for-manufacturing')).toBe('/ai-for-manufacturing');
		expect(normalizePath('/news/')).toBe('/news');
		expect(normalizePath('/demos?x=1#top')).toBe('/demos');
		expect(normalizePath('/news/%E3%83%86%E3%82%B9%E3%83%88')).toBe('/news/%E3%83%86%E3%82%B9%E3%83%88');
	});
	it('管理画面・API・ファイル・不正な値は数えない', () => {
		for (const bad of ['/kanri', '/kanri/news', '/api/track', '/uploads/a.png', '/images/a.png', '/_astro/x.js', 'news', '', '//evil.com', '/a b', '/<script>', 42, null, 'x'.repeat(300)]) {
			expect(normalizePath(bad)).toBeNull();
		}
	});
});

describe('isBot', () => {
	it('ボットと UA なしは除く', () => {
		expect(isBot(null)).toBe(true);
		expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
		expect(isBot('curl/8.0')).toBe(true);
		expect(isBot('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15')).toBe(false);
		expect(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')).toBe(false);
	});
});

describe('applyHits / summarize', () => {
	it('日付とパスごとに足し合わせる', () => {
		let month: MonthFile = { days: {} };
		month = applyHits(month, [
			{ day: '2026-12-16', path: '/', counter: [2, 1] },
			{ day: '2026-12-16', path: '/news', counter: [1, 0] },
			{ day: '2026-12-17', path: '/', counter: [1, 1] },
		]);
		month = applyHits(month, [{ day: '2026-12-17', path: '/', counter: [1, 0] }]);
		expect(month.days['2026-12-17']['/']).toEqual([2, 1]);

		const report = summarize([month], '2026-12-15', '2026-12-17');
		expect(report.days.map((d) => d.views)).toEqual([0, 3, 2]);
		expect(report.totalViews).toBe(5);
		expect(report.totalSessions).toBe(2);
		expect(report.pages[0]).toEqual({ path: '/', views: 4, sessions: 2 });
	});
	it('範囲外の日は入れない', () => {
		const month: MonthFile = { days: { '2026-11-30': { '/': [9, 9] } } };
		expect(summarize([month], '2026-12-01', '2026-12-02').totalViews).toBe(0);
	});
	it('1日のパスの種類が上限を超えたら「その他」にまとめる', () => {
		const hits = Array.from({ length: MAX_PATHS_PER_DAY + 5 }, (_, i) => ({ day: '2026-12-17', path: `/p${i}`, counter: [1, 0] as [number, number] }));
		const day = applyHits({ days: {} }, hits).days['2026-12-17'];
		expect(Object.keys(day)).toHaveLength(MAX_PATHS_PER_DAY + 1);
		expect(day[OTHER_PATH]).toEqual([5, 0]);
	});
});

describe('normalizeTourEvent', () => {
	const tours = new Map([['demo-a', 3]]);
	it('知っているデモの、範囲内のステップと決まった操作だけ通す', () => {
		for (const ok of ['tour:demo-a:step:0', 'tour:demo-a:step:2', 'tour:demo-a:complete', 'tour:demo-a:cta', 'tour:demo-a:restart']) {
			expect(normalizeTourEvent(ok, tours)).toBe(ok);
		}
	});
	it('知らないデモ・範囲外のステップ・不正な値は数えない', () => {
		for (const bad of ['tour:demo-a:step:3', 'tour:demo-a:step:02', 'tour:demo-a:step:-1', 'tour:other:step:0', 'tour:demo-a:hack', 'demo-a:step:0', 'tour:demo-a:step:0\n', '', 42, null, `tour:demo-a:${'x'.repeat(200)}`]) {
			expect(normalizeTourEvent(bad, tours)).toBeNull();
		}
	});
});

describe('ツアーの操作の集計', () => {
	it('古い月データ（events なし）にも足せて、デモごとに集計する', () => {
		let month: MonthFile = { days: { '2026-12-17': { '/': [1, 1] } } };
		month = applyHits(month, [
			{ day: '2026-12-17', path: 'tour:demo-a:step:0', counter: [2, 2], kind: 'event' },
			{ day: '2026-12-17', path: 'tour:demo-a:step:1', counter: [3, 1], kind: 'event' },
			{ day: '2026-12-17', path: 'tour:demo-a:complete', counter: [1, 1], kind: 'event' },
			{ day: '2026-12-17', path: 'tour:demo-b:step:2', counter: [1, 1], kind: 'event' },
			{ day: '2026-12-17', path: '/demos', counter: [4, 2] },
		]);
		month = applyHits(month, [{ day: '2026-12-17', path: 'tour:demo-a:step:0', counter: [1, 0], kind: 'event' }]);
		// ページの閲覧数に、ツアーの操作は混ざらない
		const report = summarize([month], '2026-12-17', '2026-12-17');
		expect(report.totalViews).toBe(5);
		expect(report.pages.map((p) => p.path).sort()).toEqual(['/', '/demos']);
		const a = report.tours.find((t) => t.slug === 'demo-a')!;
		expect(a.steps).toEqual([{ count: 3, sessions: 2 }, { count: 3, sessions: 1 }]);
		expect(a.complete).toEqual({ count: 1, sessions: 1 });
		expect(a.cta).toEqual({ count: 0, sessions: 0 });
		expect(report.tours.find((t) => t.slug === 'demo-b')!.steps).toHaveLength(3);
		// 開始した訪問の多いデモが先
		expect(report.tours[0]!.slug).toBe('demo-a');
	});
	it('範囲外の日は入れない', () => {
		const month: MonthFile = { days: {}, events: { '2026-11-30': { 'tour:demo-a:complete': [9, 9] } } };
		expect(summarize([month], '2026-12-01', '2026-12-02').tours).toEqual([]);
	});
});

describe('addDays', () => {
	it('月またぎ・年またぎ', () => {
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
	});
});

describe('recordHit（ファイル保存）', () => {
	const files = async () => (await fs.readdir(DATA_DIR).catch(() => [])).filter((f) => f.startsWith('analytics-2031-'));
	const clean = async () => {
		for (const f of await files()) await fs.rm(`${DATA_DIR}/${f}`, { force: true });
	};
	beforeEach(clean);
	afterEach(clean);

	it('同時に来たアクセスを取りこぼさず数える', async () => {
		const now = new Date('2031-05-10T03:00:00Z');
		await Promise.all([
			...Array.from({ length: 20 }, () => recordHit('/', false, now)),
			recordHit('/', true, now),
			recordHit('/news', true, now),
		]);
		// 月をまたぐ分も読み込める
		const report = await loadReport(3, new Date('2031-05-11T00:00:00Z'));
		expect(report.totalViews).toBe(22);
		expect(report.totalSessions).toBe(2);
		expect(report.pages.find((p) => p.path === '/')).toEqual({ path: '/', views: 21, sessions: 1 });
	});
});

describe('recordEvent（ファイル保存）', () => {
	const files = async () => (await fs.readdir(DATA_DIR).catch(() => [])).filter((f) => f.startsWith('analytics-2032-'));
	const clean = async () => {
		for (const f of await files()) await fs.rm(`${DATA_DIR}/${f}`, { force: true });
	};
	beforeEach(clean);
	afterEach(clean);

	it('ページの閲覧と同時に来ても、両方を取りこぼさず数える', async () => {
		const now = new Date('2032-05-10T03:00:00Z');
		await Promise.all([
			recordHit('/demos/demo-a', true, now),
			...Array.from({ length: 10 }, (_, i) => recordEvent('tour:demo-a:step:0', i === 0, now)),
			recordEvent('tour:demo-a:complete', true, now),
		]);
		const report = await loadReport(2, new Date('2032-05-11T00:00:00Z'));
		expect(report.totalViews).toBe(1);
		const tour = report.tours.find((t) => t.slug === 'demo-a')!;
		expect(tour.steps[0]).toEqual({ count: 10, sessions: 1 });
		expect(tour.complete).toEqual({ count: 1, sessions: 1 });
	});
});
