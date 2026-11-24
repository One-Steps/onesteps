/**
 * お知らせデータ。
 *
 * 将来は管理画面（CMS）から登録した内容をここに流し込む想定。
 * - カテゴリ … `newsCategories` に追加すれば、サイドバーと /news/category/○○ が自動で増える。
 * - 年（HISTORY）… 記事の日付から自動で集計する。2027 年の記事が登録されれば 2027 が自動で現れる。
 * - 画像 … 任意。未設定の記事にはプレースホルダーを表示する。
 */
export interface NewsCategory {
	/** URL に使う識別子（英数字） */
	slug: string;
	label: string;
}

export interface NewsItem {
	id: string;
	/** YYYY-MM-DD */
	date: string;
	/** newsCategories の slug */
	category: string;
	title: string;
	/** 一覧に出す抜粋（任意） */
	excerpt?: string;
	/** サムネイル画像の URL（任意・CMS で登録） */
	image?: string;
	/** 詳細ページなどのリンク先（未設定なら一覧へ） */
	href?: string;
}

export const newsCategories: NewsCategory[] = [
	{ slug: 'exhibition', label: '展示会' },
	{ slug: 'press', label: 'プレスリリース' },
];

/** 以下はダミーデータ。CMS 連携時に差し替える。 */
export const newsItems: NewsItem[] = [
	{
		id: 'dummy-6',
		date: '2026-11-20',
		category: 'press',
		title: 'プレスリリースのタイトルが入ります（ダミー）',
		excerpt: 'ここに記事の抜粋が入ります。本文の冒頭部分などを表示します。ダミーのテキストです…',
	},
	{
		id: 'dummy-5',
		date: '2026-11-12',
		category: 'exhibition',
		title: '展示会出展のお知らせのタイトルが入ります（ダミー）',
		excerpt: 'ここに記事の抜粋が入ります。開催日時や会場などの概要を表示します。ダミーのテキストです…',
	},
	{
		id: 'dummy-4',
		date: '2026-03-10',
		category: 'press',
		title: '長いタイトルの場合は折り返して表示されます。プレスリリースのタイトルが入ります（ダミー）',
		excerpt: 'ここに記事の抜粋が入ります。ダミーのテキストです…',
	},
	{
		id: 'dummy-3',
		date: '2026-01-22',
		category: 'exhibition',
		title: '展示会出展のお知らせのタイトルが入ります（ダミー）',
	},
	{
		id: 'dummy-2',
		date: '2025-12-15',
		category: 'press',
		title: '2025年のプレスリリースのタイトルが入ります（ダミー）',
		excerpt: 'ここに記事の抜粋が入ります。ダミーのテキストです…',
	},
	{
		id: 'dummy-1',
		date: '2025-06-02',
		category: 'exhibition',
		title: '2025年の展示会出展のお知らせのタイトルが入ります（ダミー）',
	},
];

const byNewest = (a: NewsItem, b: NewsItem) => b.date.localeCompare(a.date);

export function getAllNews(): NewsItem[] {
	return [...newsItems].sort(byNewest);
}

/** トップページ用に新しい順で件数を絞って返す。 */
export function getLatestNews(limit = 3): NewsItem[] {
	return getAllNews().slice(0, limit);
}

export function getNewsByCategory(slug: string): NewsItem[] {
	return getAllNews().filter((n) => n.category === slug);
}

export function getNewsByYear(year: string | number): NewsItem[] {
	return getAllNews().filter((n) => n.date.startsWith(`${year}-`));
}

/** 記事が存在する年を新しい順で返す（HISTORY 用）。 */
export function getNewsYears(): string[] {
	return [...new Set(newsItems.map((n) => n.date.slice(0, 4)))].sort((a, b) => b.localeCompare(a));
}

export function getCategoryLabel(slug: string): string {
	return newsCategories.find((c) => c.slug === slug)?.label ?? slug;
}

export function formatNewsDate(date: string): string {
	return date.replaceAll('-', '.');
}

export function newsHref(item: NewsItem): string {
	return item.href ?? '/news';
}
