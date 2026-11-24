/**
 * 資料ダウンロードのデータ。
 * 画像は持たない（将来、管理画面 CMS から登録する想定）。
 */
export interface DownloadItem {
	id: string;
	title: string;
	/** ダウンロード先 URL（PDF や申込フォーム）。 */
	href: string;
	/** true の間は「近日公開予定」の枠として表示する。 */
	comingSoon?: boolean;
}

/** 以下はダミーデータ。CMS 連携時に差し替える。 */
export const downloads: DownloadItem[] = [
	{ id: 'dummy-1', title: '資料タイトルが入ります（ダミー）', href: '#download' },
	{ id: 'dummy-2', title: '資料タイトルが入ります。長い場合は折り返して表示されます（ダミー）', href: '#download' },
	{ id: 'coming-soon', title: '', href: '', comingSoon: true },
];
