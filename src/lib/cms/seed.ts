import type { DownloadItem, Exhibition, NewsCategory, NewsPost, SiteSettings } from './types';

/**
 * 初回起動時（data/ にファイルがないとき）の初期データ。
 * 管理画面で保存すると data/ に書き出され、以降はそちらが使われる。
 * ダミーの記事・資料は、管理画面から削除または書き換えてください。
 */
const stamp = '2026-11-24T00:00:00.000Z';

export const seedCategories: NewsCategory[] = [
	{ slug: 'exhibition', label: '展示会' },
	{ slug: 'press', label: 'プレスリリース' },
];

function post(slug: string, date: string, category: string, title: string, excerpt = ''): NewsPost {
	return {
		slug,
		title,
		date,
		category,
		status: 'published',
		excerpt,
		body: excerpt,
		image: '',
		imageAlt: '',
		externalUrl: '',
		createdAt: stamp,
		updatedAt: stamp,
	};
}

export const seedNews: NewsPost[] = [
	post(
		'dummy-6',
		'2026-11-20',
		'press',
		'プレスリリースのタイトルが入ります（ダミー）',
		'ここに記事の抜粋が入ります。本文の冒頭部分などを表示します。ダミーのテキストです…',
	),
	post(
		'dummy-5',
		'2026-11-12',
		'exhibition',
		'展示会出展のお知らせのタイトルが入ります（ダミー）',
		'ここに記事の抜粋が入ります。開催日時や会場などの概要を表示します。ダミーのテキストです…',
	),
	post(
		'dummy-4',
		'2026-03-10',
		'press',
		'長いタイトルの場合は折り返して表示されます。プレスリリースのタイトルが入ります（ダミー）',
		'ここに記事の抜粋が入ります。ダミーのテキストです…',
	),
	post('dummy-3', '2026-01-22', 'exhibition', '展示会出展のお知らせのタイトルが入ります（ダミー）'),
	post(
		'dummy-2',
		'2025-12-15',
		'press',
		'2025年のプレスリリースのタイトルが入ります（ダミー）',
		'ここに記事の抜粋が入ります。ダミーのテキストです…',
	),
	post('dummy-1', '2025-06-02', 'exhibition', '2025年の展示会出展のお知らせのタイトルが入ります（ダミー）'),
];

function download(id: string, title: string, status: DownloadItem['status'], href = ''): DownloadItem {
	return { id, title, description: '', image: '', href, status, createdAt: stamp, updatedAt: stamp };
}

export const seedDownloads: DownloadItem[] = [
	download('dummy-1', '資料タイトルが入ります（ダミー）', 'published', '#download'),
	download('dummy-2', '資料タイトルが入ります。長い場合は折り返して表示されます（ダミー）', 'published', '#download'),
	download('coming-soon', '', 'comingSoon'),
];

export const seedSettings: SiteSettings = {
	newsLead: 'One StepSの最新情報をお届けします。',
	downloadLead: 'AI活用の進め方やサービスの概要をまとめた資料です。ぜひご活用ください。',
};

function exhibition(id: string, name: string, startDate: string, endDate: string, venue: string, booth: string): Exhibition {
	return {
		id,
		name,
		startDate,
		endDate,
		venue,
		booth,
		description: '',
		image: '',
		url: '',
		status: 'published',
		createdAt: stamp,
		updatedAt: stamp,
	};
}

export const seedExhibitions: Exhibition[] = [
	exhibition('dummy-1', '展示会名が入ります（ダミー・出展予定）', '2027-02-18', '2027-02-20', '東京ビッグサイト', '東1ホール B-12'),
	exhibition('dummy-2', '展示会名が入ります（ダミー）', '2026-06-10', '2026-06-12', '幕張メッセ', '3ホール C-05'),
	exhibition('dummy-3', '2025年の展示会名が入ります（ダミー）', '2025-10-08', '2025-10-10', 'インテックス大阪', '2号館 A-21'),
];
