import type { LpPage } from './lp-pages';

/** LP末尾と、資料・お問い合わせの遷移先で使うサービス別の案内。 */
export const lpContact = {
	manufacturing: {
		overview: 'サービスの概要、各エージェントの機能、導入の進め方をまとめた資料です。',
		contents: ['図面AIエージェント', '工程管理AIエージェント', '生産計画・発注予測AIエージェント', 'オーダーメイド開発'],
		title: '貴社のデータで検証を依頼',
		text: '実際の図面・工程・発注データを使って、AIでどこまでできるかを確かめます。',
		button: '検証を依頼する',
		ogImage: '/images/og/manufacturing.jpg',
		photo: '/images/business/ai-for-manufacturing.jpg',
	},
	development: {
		overview: 'AI開発の事例、技術検証から導入までの進め方をまとめた資料です。',
		contents: ['開発事例', 'AIと人の役割分担', '技術検証の進め方', '開発・運用体制'],
		title: 'オーダーメイドAI開発のご相談',
		text: '貴社の業務やデータを伺い、AIに任せる作業と、開発前に検証するポイントを整理します。',
		button: '開発について相談する',
		ogImage: '/images/og/ai-development.jpg',
		photo: '/images/custom-ai-development-poster.jpg',
	},
	consulting: {
		overview: 'AIコンサルティングの支援領域、進め方、部門ごとのプロジェクト例をまとめた資料です。',
		contents: ['AI活用の優先順位づけ', '推進体制とデータ整備', '検証と効果測定', '部門別のプロジェクト例'],
		title: 'AI活用の進め方のご相談',
		text: '現場のお悩みや検討状況を伺い、どの業務から、誰と、どう進めるかを一緒に整理します。',
		button: 'AI活用について相談する',
		ogImage: '/images/og/ai-consulting.jpg',
		photo: '/images/ai-consulting-poster.jpg',
	},
	training: {
		overview: '研修の進め方、対応するAIツール、実際の業務を題材にした演習例をまとめた資料です。',
		contents: ['研修の進め方', '利用できるAIツール', '業務別の演習例', '助成金の活用'],
		title: '貴社に合わせたAI研修のご相談',
		text: '参加人数やご利用中のAIツールを伺い、実際の業務に合わせた研修内容をご提案します。',
		button: '研修について相談する',
		ogImage: '/images/og/ai-training.jpg',
		photo: '/images/training/workshop.webp',
	},
} satisfies Record<LpPage['variant'], {
	overview: string;
	contents: string[];
	title: string;
	text: string;
	button: string;
	ogImage: string;
	photo: string;
}>;
