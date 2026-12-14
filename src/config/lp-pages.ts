import { services } from './services';
import type { documents } from './contact';

/**
 * 「戻り先」にできる LP（サービスのページ）。
 * LP からデモ・お知らせのページへ移ったとき、そこから元の LP に戻れるようにする（?from=）。
 * 外部から任意の URL を指定されないよう、ここに載っているパスだけを受け付ける。
 */
export interface LpNavItem {
	label: string;
	/** LP の中では #solution のようなページ内リンク。他のページでは「LP のパス＋#…」にして使う */
	href: string;
}

export interface LpPage {
	path: string;
	variant: keyof typeof documents;
	serviceId: string;
	/** サービス名（services.ts と同じ） */
	label: string;
	/**
	 * ヘッダーの形。
	 * bar：動画のヘッダー（ロゴ・目次・デモ・資料ダウンロード）／simple：ロゴ・サービス名・目次・お問い合わせ
	 */
	kind: 'bar' | 'simple';
	/** ページ内の目次 */
	nav: LpNavItem[];
	/** 「デモを見る」ボタンを出すか（bar のとき） */
	demos: boolean;
	/** 「資料ダウンロード」の行き先 */
	download: string;
	/** 「お問い合わせ」の行き先（LP の中でのリンク） */
	contact: string;
}

/** サービス（LP）ごとのヘッダーの内容。LP 本体と、デモ・お知らせのページで同じものを使う。 */
const details: Record<string, Omit<LpPage, 'path' | 'label' | 'serviceId' | 'download' | 'contact'>> = {
	'/ai-for-manufacturing': {
		variant: 'manufacturing',
		kind: 'bar',
		demos: true,
		nav: [
			{ label: 'ソリューション', href: '#solution' },
			{ label: '当社の特徴', href: '#strength' },
			{ label: '導入効果', href: '#effect' },
			{ label: '提携', href: '#partners' },
			{ label: 'お問い合わせ', href: '/contact' },
		],
	},
	'/ai-development': {
		variant: 'development',
		kind: 'bar',
		demos: true,
		nav: [
			{ label: 'ソリューション', href: '#solution' },
			{ label: '強み', href: '#strength' },
			{ label: '開発実績', href: '#works' },
			{ label: '提携', href: '#partners' },
			{ label: 'お問い合わせ', href: '/contact?type=ai-development' },
		],
	},
	'/ai-for-consulting': {
		variant: 'consulting',
		kind: 'bar',
		demos: false,
		nav: [
			{ label: '支援領域', href: '#scope' },
			{ label: '支援の形', href: '#forms' },
			{ label: '強み', href: '#strength' },
			{ label: 'プロジェクト例', href: '#cases' },
			{ label: '協業', href: '#experience' },
			{ label: 'FAQ', href: '#faq' },
		],
	},
	'/ai-for-training': {
		variant: 'training',
		kind: 'bar',
		demos: false,
		nav: [
			{ label: '進め方', href: '#steps' },
			{ label: 'AIツール', href: '#tools' },
			{ label: '強み', href: '#strength' },
			{ label: '提携', href: '#partners' },
			{ label: '業務例', href: '#topics' },
			{ label: '助成金', href: '#subsidy' },
		],
	},
};

export const lpPages: LpPage[] = services
	.filter((s) => s.href?.startsWith('/ai-'))
	.map((s) => ({
		path: s.href as string,
		serviceId: s.id,
		label: s.title,
		download: `${s.href}/download`,
		contact: s.id === 'ai-for-manufacturing' ? '/contact' : `/contact?type=${s.id}`,
		...details[s.href as string],
	}));

export function getLpPage(path: string): LpPage {
	const page = lpPages.find((p) => p.path === path);
	if (!page) throw new Error(`LP が見つかりません: ${path}`);
	return page;
}

/** LP の外のページから、LP の中を指すリンクにする（#solution → /ai-development#solution） */
export function inLp(page: LpPage, href: string): string {
	return href.startsWith('#') ? `${page.path}${href}` : href;
}

export interface LpOrigin {
	path: string;
	label: string;
	/** LP の中で、リンクを押した節の id（戻ったときにそこまでスクロールする） */
	at: string;
	/** 戻り先のリンク */
	href: string;
}

const SECTION_ID = /^[A-Za-z][\w-]{0,40}$/;

/** URL の ?from= と ?at= から、戻り先の LP を読み取る。なければ undefined。 */
export function resolveLpOrigin(search: string | URLSearchParams): LpOrigin | undefined {
	const params = typeof search === 'string' ? new URLSearchParams(search) : search;
	const page = lpPages.find((p) => p.path === params.get('from'));
	if (!page) return undefined;
	const at = params.get('at') ?? '';
	const section = SECTION_ID.test(at) ? at : '';
	return { ...page, at: section, href: section ? `${page.path}#${section}` : page.path };
}
