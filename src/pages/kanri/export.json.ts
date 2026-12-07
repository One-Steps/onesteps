import type { APIRoute } from 'astro';
import { getCategories } from '../../lib/cms/categories';
import { listDownloads } from '../../lib/cms/downloads';
import { listExhibitions } from '../../lib/cms/exhibitions';
import { listInquiries } from '../../lib/cms/inquiries';
import { listWorks } from '../../lib/cms/works';
import { listMedia } from '../../lib/cms/media';
import { listAllPosts } from '../../lib/cms/news';
import { getSettings } from '../../lib/cms/settings';

export const prerender = false;

/** バックアップ用に、お知らせ・資料・カテゴリ・設定・お問い合わせをまとめて書き出す（画像・ファイル本体は含まない）。 */
export const GET: APIRoute = async () => {
	const [news, categories, downloads, settings, media, inquiries, exhibitions, works] = await Promise.all([
		listAllPosts(),
		getCategories(),
		listDownloads(),
		getSettings(),
		listMedia(),
		listInquiries(),
		listExhibitions(),
		listWorks(),
	]);
	const stamp = new Date().toISOString().slice(0, 10);
	return new Response(
		JSON.stringify({ exportedAt: new Date().toISOString(), news, categories, downloads, settings, media, inquiries, exhibitions, works }, null, 2),
		{
			headers: {
				'Content-Type': 'application/json; charset=utf-8',
				'Content-Disposition': `attachment; filename="onesteps-backup-${stamp}.json"`,
			},
		},
	);
};
