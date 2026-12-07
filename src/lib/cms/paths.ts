import path from 'node:path';
import { env } from './env';

/**
 * 管理画面が書き込むデータの置き場所。
 * 環境変数 DATA_DIR で変更できる（本番では永続ディスクを指定する）。
 * 既定はプロジェクト直下の `data/`。
 */
export const DATA_DIR = path.resolve(env('DATA_DIR') || './data');

export const FILES = {
	news: path.join(DATA_DIR, 'news.json'),
	categories: path.join(DATA_DIR, 'categories.json'),
	downloads: path.join(DATA_DIR, 'downloads.json'),
	exhibitions: path.join(DATA_DIR, 'exhibitions.json'),
	works: path.join(DATA_DIR, 'works.json'),
	settings: path.join(DATA_DIR, 'settings.json'),
	media: path.join(DATA_DIR, 'media.json'),
	inquiries: path.join(DATA_DIR, 'inquiries.json'),
	auth: path.join(DATA_DIR, 'auth.json'),
	secret: path.join(DATA_DIR, 'secret.key'),
} as const;

export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const UPLOAD_URL_PREFIX = '/uploads/';
