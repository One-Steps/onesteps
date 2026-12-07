/** 管理画面（CMS）で扱うデータの型と、画面側でも使う小さな関数。 */

export type PostStatus = 'published' | 'draft';

export interface NewsCategory {
	/** URL に使う識別子（英数字とハイフン）。作成後は変更しない。 */
	slug: string;
	label: string;
}

export interface NewsPost {
	/** URL に使う識別子。/news/○○ になる。 */
	slug: string;
	title: string;
	/** YYYY-MM-DD。未来の日付なら、その日になるまで公開されない（予約公開）。 */
	date: string;
	category: string;
	status: PostStatus;
	/** 一覧に出す抜粋 */
	excerpt: string;
	/** 本文（Markdown） */
	body: string;
	/** サムネイル画像の URL */
	image: string;
	imageAlt: string;
	/** 設定すると、一覧からこの外部ページへ移動する（プレスリリース掲載先など） */
	externalUrl: string;
	createdAt: string;
	updatedAt: string;
}

export type DownloadStatus = 'published' | 'draft' | 'comingSoon';

export interface DownloadItem {
	id: string;
	title: string;
	/** カードに添える短い説明（任意） */
	description: string;
	/** サムネイル画像の URL（任意。なければアイコンを表示） */
	image: string;
	/** ダウンロード先（アップロードした PDF や、申込フォームの URL） */
	href: string;
	/** published=表示 / comingSoon=「近日公開予定」の枠 / draft=非表示 */
	status: DownloadStatus;
	createdAt: string;
	updatedAt: string;
}

export type ExhibitionStatus = 'published' | 'draft';

export interface Exhibition {
	id: string;
	/** 展示会の名前 */
	name: string;
	/** 開催初日（YYYY-MM-DD） */
	startDate: string;
	/** 開催最終日（YYYY-MM-DD）。1日だけの開催なら空でよい */
	endDate: string;
	/** 会場 */
	venue: string;
	/** 小間番号・ブース番号 */
	booth: string;
	/** 出展内容などの短い説明（任意） */
	description: string;
	/** 画像（任意。ブースの写真や展示会のロゴなど） */
	image: string;
	/** 展示会の公式サイトなど、詳しく見られるページ（任意） */
	url: string;
	status: ExhibitionStatus;
	createdAt: string;
	updatedAt: string;
}

export type WorkStatus = 'published' | 'draft';

/** 開発実績の本文の1行（「課題」「つくったもの」など、見出しと文章の組） */
export interface WorkRow {
	label: string;
	text: string;
}

/** オーダーメイドAI開発ページの「開発実績」。一覧にはカード、「詳細を確認する」で本文を開く。 */
export interface WorkItem {
	id: string;
	/** 業界（カードの上のタグ。社名は載せない） */
	industry: string;
	title: string;
	/** カードに載せる画像（任意） */
	image: string;
	/** 詳細に並べる「見出し：文章」 */
	rows: WorkRow[];
	/** 詳細の最後に添える注記（任意。「検証・デモの段階の取り組みを含みます。」など） */
	note: string;
	/** 表示順（小さいほど先） */
	order: number;
	status: WorkStatus;
	createdAt: string;
	updatedAt: string;
}

export interface SiteSettings {
	/** お知らせ一覧の見出し下の文 */
	newsLead: string;
	/** 資料ダウンロードの見出し下の文 */
	downloadLead: string;
}

export interface MediaItem {
	id: string;
	/** UPLOAD_DIR からの相対パス（例: 2026/11/ab12cd-photo.jpg） */
	file: string;
	/** 公開 URL（/uploads/...） */
	url: string;
	/** サムネイルの URL（画像のみ） */
	thumb: string;
	/** アップロード時の元のファイル名 */
	name: string;
	mime: string;
	kind: 'image' | 'file';
	size: number;
	width: number;
	height: number;
	alt: string;
	createdAt: string;
}

/** 今日の日付（日本時間）を YYYY-MM-DD で返す。 */
export function todayJst(now = new Date()): string {
	return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(now);
}

export function formatNewsDate(date: string): string {
	return date.replaceAll('-', '.');
}

/** 公開サイトに出してよい記事か。 */
export function isPostLive(post: NewsPost, today = todayJst()): boolean {
	return post.status === 'published' && post.date <= today;
}

export type PostState = 'live' | 'scheduled' | 'draft';

export function postState(post: NewsPost, today = todayJst()): PostState {
	if (post.status === 'draft') return 'draft';
	return post.date > today ? 'scheduled' : 'live';
}

export function formatBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** 展示会の開催状況：開催前 / 開催中 / 終了 */
export type ExhibitionPhase = 'upcoming' | 'ongoing' | 'past';

export function exhibitionPhase(e: Pick<Exhibition, 'startDate' | 'endDate'>, today = todayJst()): ExhibitionPhase {
	const end = e.endDate || e.startDate;
	if (today < e.startDate) return 'upcoming';
	return today <= end ? 'ongoing' : 'past';
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

function dateParts(date: string) {
	const [y, m, d] = date.split('-');
	const w = WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
	return { y, m, d, w };
}

/** 開催期間の表示（例：2027.02.18（木）〜02.20（土）） */
export function formatExhibitionPeriod(e: Pick<Exhibition, 'startDate' | 'endDate'>): string {
	const a = dateParts(e.startDate);
	const head = `${a.y}.${a.m}.${a.d}（${a.w}）`;
	if (!e.endDate || e.endDate === e.startDate) return head;
	const b = dateParts(e.endDate);
	const tail = a.y === b.y ? `${b.m}.${b.d}（${b.w}）` : `${b.y}.${b.m}.${b.d}（${b.w}）`;
	return `${head}〜${tail}`;
}
