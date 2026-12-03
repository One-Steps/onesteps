import type { FlowPhase } from '../lib/tour/phases';

/**
 * デモごとの業務の流れ (ツアーの上の帯と、はじめにの一覧に出す)。
 * from はツアー (src/tours/<slug>.json) のステップの id。撮り直して id が変わったらビルドが止まるので、ここを直す
 */
export const tourFlows: Record<string, FlowPhase[]> = {
	'drawing-layout-estimate': [
		{ label: '図面を読む', role: 'ai', usually: '図面を見ながら部屋の形と寸法を拾っている', from: 'select-drawing' },
		{ label: '敷く範囲を決める', role: 'human', usually: '敷く範囲を図面に手で描き込んでいる', from: 'add-area' },
		{ label: '割付を考える', role: 'ai', usually: '置き方を何通りも手で試している', from: 'plan-options' },
		{ label: '見積りにまとめる', role: 'ai', usually: '部材を数え、表計算で金額を出している', from: 'bom' },
	],
	'elevation-layout-quantity': [
		{ label: '展開図を読む', role: 'ai', usually: '展開図から壁と開口の寸法を拾っている', from: 'select-drawing' },
		{ label: '人が確かめて直す', role: 'human', usually: '拾った寸法を、図面と見比べて確かめている', from: 'review' },
		{ label: '割付を考える', role: 'ai', usually: '切り物が細くならないよう、割付を手で試している', from: 'room' },
		{ label: '数量と仕上がりを出す', role: 'ai', usually: '枚数と加工寸法を 1 枚ずつ計算している', from: 'export' },
	],
	'procurement-agent': [
		{ label: '納期を確認する', role: 'ai', usually: '仕入先へ 1 社ずつメールや電話で確認している', from: 'dashboard' },
		{ label: '返信を読み取る', role: 'ai', usually: '返信を読んで、納期を台帳に手で写している', from: 'reply' },
		{ label: '例外を承認する', role: 'human', usually: '遅れの影響を自分で調べてから判断している', from: 'approve-due' },
		{ label: '計画を組み直す', role: 'ai-then-human', usually: '遅れのたびに、検査の日程と担当者を組み直している', from: 'replan' },
	],
	'order-timing-forecast': [
		{ label: '遅れのクセを数える', role: 'ai', usually: '仕入先の遅れやすさは、担当者の記憶にしかない', from: 'suppliers' },
		{ label: '発注期限を出す', role: 'ai', usually: '発注のタイミングを、経験と勘で決めている', from: 'board' },
		{ label: '期限の理由を確かめる', role: 'ai-then-human', usually: 'なぜその日なのかを、人に説明できない', from: 'detail' },
		{ label: '発注案を承認する', role: 'human', usually: '発注の数量を、表計算で手作りしている', from: 'proposal' },
	],
	'co-order-analysis': [
		{ label: '一緒に出る組を数える', role: 'ai', usually: 'よく一緒に出る部品を、担当者の記憶で覚えている', from: 'overview' },
		{ label: '意味のある組の候補を出す', role: 'ai', usually: 'どの組に注目すればよいか、統計を知らないと分からない', from: 'candidates' },
		{ label: '候補を確かめて決める', role: 'human', usually: 'なぜ一緒に出るのかを、現場に聞いて確かめている', from: 'adopt' },
		{ label: 'セットと在庫に生かす', role: 'ai-then-human', usually: '片方だけ欠品して、修理の部品がそろわない', from: 'uses' },
	],
	'answer-and-improve': [
		{ label: '質問に答える', role: 'ai', usually: 'よくある質問にも担当者が 1 件ずつ答えている', from: 'ask' },
		{ label: '答えられない質問を集める', role: 'ai', usually: '答えられなかった質問は、記録に残らず埋もれている', from: 'improvements' },
		{ label: 'QA を足す', role: 'human', usually: 'FAQ の更新は、担当者の気づき頼みになっている', from: 'create-qa' },
		{ label: '次から答える', role: 'ai', usually: '同じ質問が、また担当者に回ってくる', from: 'ask-again' },
	],
};
