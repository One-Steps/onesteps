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
		id: 'ai-for-construction',
		image: '/images/business/ai-for-construction.jpg',
		title: 'One StepS AI for 建設',
		body: [
			'建設・設備分野の図面業務に、AIで取り組むサービスです。',
			'図面からの積算・割付や検図など、担当者の目視と経験に頼ってきた作業を、AIが読み取り・一次チェック・案の比較まで支援します。書式がばらばらな図面でも、AIが担う部分と人が確認する部分を切り分けて設計し、確認工数と見落としのリスクを減らします。',
		],
	},
	{
		id: 'ai-consulting',
		image: '/images/business/ai-consulting.jpg',
		title: 'One StepS AIコンサルティング',
		body: [
			'AI活用で「何から始めるか」「誰が旗を振るか」で止まっている企業を、発注者側の立場で伴走します。',
			'現場の業務課題の洗い出しと優先順位づけから、必要なデータや暗黙知の特定、技術検証、ベンダー選定、開発ディレクション、社内への定着までを一貫して支援します。PoCで終わらせず、経営の意思決定につながる形で本格導入へ導きます。',
		],
	},
	{
		id: 'ai-training',
		image: '/images/business/ai-training.jpg',
		title: 'One StepS AI研修',
		body: [
			'AIを導入する入口として、自社の業務を題材にしたワークショップ形式の研修を提供しています。',
			'講義を聞いて終わりにせず、受講者が自分の業務で手を動かし、手順書やひな形を持ち帰れる設計です。出力の確認の仕方も演習に組み込み、研修後も使い方を更新し続ける仕組みまで含めて、現場への定着を支援します。',
		],
	},
	{
		id: 'sellpro',
		image: '/images/business/sellpro.png',
		imageKind: 'logo',
		title: 'スライドAI SellPro',
		body: [
			'スライドと議事録の作成に特化したAIエージェントです。',
			'簡単な指示を入れるだけで、構成からデザインまで整えたスライドを自動生成し、自社のテンプレートやトンマナにも合わせられます。資料作成にかかる工数を大幅に減らし、担当者が提案や顧客との対話といった本来の業務に集中できる環境をつくります。',
		],
	},
];
