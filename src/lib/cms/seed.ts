import type { DownloadItem, Exhibition, NewsCategory, NewsPost, SiteSettings, WorkItem } from './types';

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

function work(id: string, order: number, industry: string, title: string, rows: [string, string][], note = ''): WorkItem {
	return {
		id,
		industry,
		title,
		image: '',
		rows: rows.map(([label, text]) => ({ label, text })),
		note,
		order,
		status: 'published',
		createdAt: stamp,
		updatedAt: stamp,
	};
}

/** オーダーメイドAI開発ページの「開発実績」。お客様の許可の範囲で、業界のみを記載する。 */
export const seedWorks: WorkItem[] = [
	work('finance-loan', 10, '金融', '融資審査の判断を、根拠つきで支える', [
		['課題', '承認・謝絶の判断が審査担当者の経験に依存し、根拠を第三者が確認しにくい状態でした。'],
		[
			'つくったもの',
			'蓄積された継続融資案件の複数年分のデータから、承認・謝絶を予測するモデルを構築しました。財務指標が判断にどれだけ影響したかを可視化し、案件ごとに「なぜその結果か」を数値で示します。',
		],
		['設計のポイント', '謝絶案件が少ないデータの偏りに対し、モデルだけで解かず、データの取り方・増やし方の提案まで行いました。'],
		['任せ方', 'AIは予測と根拠の提示。判断は審査担当者。'],
	]),
	work('retail-avatar', 20, '小売', '著名人のAIアバターが、店頭で接客する', [
		['課題', '店頭の接客の一部を自動化したい。同時に、これまでにない顧客体験をつくりたい。'],
		[
			'つくったもの',
			'写真1枚から著名人のAIアバターを生成し、AI音声で本人の声色や話し方に近づけました。接客マニュアルを学習したAIが、お客様の質問に応答します。リリース初日から、多くのお客様が店頭で利用しました。',
		],
	]),
	work('information-service', 30, '情報サービス', '会員一人ひとりへの文章を、自動で生成', [
		['課題', '会員ごとの文章づくりと、相性の良い相手の見極めに、工数がかかっていました。'],
		['つくったもの', 'Azure OpenAIによる文章の自動生成と、類似度検索を組み合わせた仕組みを構築しました。毎月、多数の会員向けの文章生成を行っています。'],
	]),
	work(
		'construction-drawing',
		40,
		'建設・住宅設備',
		'図面を読み取り、検図・割付・積算まで',
		[
			['課題', '図面の確認、設置位置や敷設の割付、概算の積算が、担当者の経験と目視に依存していました。'],
			[
				'つくったもの',
				'図面（PDF）をAIが読み取り、部屋や開口を認識。割付案を複数つくり、枚数や概算を比べられるようにしました。検図では、図面を法令や基準に照らして確認する仕組みを検証しました。',
			],
			['設計のポイント', '図面は書式がばらばらなため、いきなり全自動にせず、AIが読み取れる部分と人が確認する部分を切り分けます。'],
			['任せ方', 'AIは図面の読取り。システムは寸法・数量・概算の計算。人は読取り結果の確認と修正。'],
		],
		'検証・デモの段階の取り組みを含みます。',
	),
	work('power-data', 50, '電力データ活用', '異常の検知から、原因の推定、改善の提案まで', [
		['課題', '電力データはあるものの活用しきれず、判断が熟練コンサルタントの経験に依存していました。'],
		[
			'つくったもの',
			'複数年分の電力データで、異常の検知、原因の推定、改善の提案までを通す試作（MVP）を実証しました。回路の特性ごとに、できることと難しいことを切り分け、本開発に進む投資判断の材料を明確にしました。',
		],
	]),
	work('pmo-enterprise', 60, '全社のAI推進', '大手企業のPMO', [
		['課題', '何から着手すべきか優先順位が決まらず、AI活用を主導できる人材も不足していました。各ベンダーへの個別発注では、全体を見る役割が不在でした。'],
		[
			'支援',
			'開発会社としてではなく、発注者様の側に立つPMOとして参画しました。現場で課題を洗い出し、テーマの優先順位づけ、ベンダーの選定・調整、開発ディレクション、社内への定着までを支援。月次で経営層が出席する会議を運営し、進捗・投資判断・次の打ち手を経営の議題として扱っています。',
		],
	]),
];
