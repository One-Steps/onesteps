export interface Service {
	id: string;
	title: string;
	/** 段落ごとに配列で持つ */
	body: string[];
	/** 詳細ページがあるとき、行全体がこのリンクになる */
	href?: string;
	/** ホバー時に表示する画像（public 配下のパス） */
	image: string;
	/** 'logo' は余白つきの白背景で全体を表示（contain） */
	imageKind?: 'photo' | 'logo';
}

export const services: Service[] = [
	{
		id: 'ai-for-manufacturing',
		href: '/ai-for-manufacturing',
		image: '/images/business/ai-for-manufacturing.jpg',
		title: '受入検査AI/図面読み取り部品抽出 AI for 製造',
		body: [
			'One StepSでは、製造業の現場に潜む課題を、生成AIとデータ活用で解決する取り組みを提供しています。',
			'検査の人員配置や発注判断、機器の選定など、熟練者の頭の中にある「暗黙知」を現場ヒアリングで言語化し、AIが扱える形に構造化します。判断の根拠まで示すことで、属人化した業務を、現場が納得して使える仕組みに置き換えます。',
		],
	},
	{
		id: 'ai-development',
		href: '/ai-development',
		// 専用の画像ができるまでの仮。差し替えるときは public/images/business/ に置いて、ここのパスを変える
		image: '/images/business/ai-consulting.jpg',
		title: 'One StepS オーダーメイドAI開発',
		body: [
			'業務のどこをAIに、どこをシステムに、どこを人の確認にするか。最初にお客様と一緒に決めてから、AIを開発します。',
			'金融・小売・情報サービス・建設・電力など、幅広い業界での開発実績があります。現場のヒアリングと小さな検証を重ねて、人が確認・修正できる形で、いまの業務の流れに組み込みます。開発のアイデア段階から、発注者様の側に立つPMOとしての支援にも対応します。',
		],
	},
	{
		id: 'ai-consulting',
		href: '/ai-for-consulting',
		image: '/images/business/ai-consulting.jpg',
		title: 'One StepS AIコンサルティング',
		body: [
			'AI活用で「何から始めるか」「誰が旗を振るか」で止まっている企業を、発注者側の立場で伴走します。',
			'現場の業務課題の洗い出しと優先順位づけから、必要なデータや暗黙知の特定、技術検証、ベンダー選定、開発ディレクション、社内への定着までを一貫して支援します。PoCで終わらせず、経営の意思決定につながる形で本格導入へ導きます。',
		],
	},
	{
		id: 'ai-training',
		href: '/ai-for-training',
		image: '/images/business/ai-training.jpg',
		title: 'One StepS AI研修',
		body: [
			'AIを導入する入口として、自社の業務を題材にしたワークショップ形式の研修を提供しています。',
			'講義を聞いて終わりにせず、受講者が自分の業務で手を動かし、手順書やひな形を持ち帰れる設計です。出力の確認の仕方も演習に組み込み、研修後も使い方を更新し続ける仕組みまで含めて、現場への定着を支援します。',
		],
	},
	{
		id: 'sellpro',
		href: 'https://sellpro.jp/',
		image: '/images/business/sellpro.png',
		imageKind: 'logo',
		title: 'スライドAI SellPro',
		body: [
			'スライドと議事録の作成に特化したAIエージェントです。',
			'簡単な指示を入れるだけで、構成からデザインまで整えたスライドを自動生成し、自社のテンプレートやトンマナにも合わせられます。資料作成にかかる工数を大幅に減らし、担当者が提案や顧客との対話といった本来の業務に集中できる環境をつくります。',
		],
	},
];
