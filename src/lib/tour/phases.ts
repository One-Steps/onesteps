/**
 * ツアーの「業務の流れ」(段階)。どのステップから次の段階に入るかを from (ステップの id) で決める。
 * 定義はサイト側 (src/config/tour-flows.ts) に置き、tour.json の形式は変えない (取り込みで上書きされないように)
 */
import type { TourJson } from './types';

/** 誰がやるか */
export type FlowRole = 'ai' | 'human' | 'ai-then-human';
export type FlowPhase = {
	/** 段階の名前 (業務の言葉) */
	label: string;
	role: FlowRole;
	/** ふだんは人がどうしているか (「ふだんは」は表示側で前に付ける) */
	usually: string;
	/** この段階の最初のステップの id */
	from: string;
};

export const ROLE_LABELS: Record<FlowRole, string> = {
	ai: 'AI がやる',
	human: '人が判断',
	'ai-then-human': 'AI が案・人が承認',
};

/** 件数と字数の上限 (字数はコードポイントで数える) */
export const FLOW_LIMITS = { min: 3, max: 5, labelChars: 12, usuallyChars: 40 } as const;

const chars = (s: string) => [...s].length;

/** 段階の定義を確かめる。撮り直しでステップの id が変わったときなどに、ビルドを止めて気づけるようにする */
export function validatePhases(phases: FlowPhase[], tour: TourJson): FlowPhase[] {
	const fail = (why: string): never => {
		throw new Error(`業務の流れの定義が正しくありません (${tour.slug}): ${why}`);
	};
	if (phases.length < FLOW_LIMITS.min || phases.length > FLOW_LIMITS.max) fail(`段階は ${FLOW_LIMITS.min}〜${FLOW_LIMITS.max} 個にします (今は ${phases.length} 個)`);
	const ids = tour.steps.map((s) => s.id);
	let last = -1;
	for (const p of phases) {
		const i = ids.indexOf(p.from);
		if (i < 0) fail(`from の「${p.from}」がツアーのステップにありません`);
		if (i <= last) fail(`from の「${p.from}」が前の段階より後ろにありません`);
		last = i;
		if (chars(p.label) > FLOW_LIMITS.labelChars) fail(`名前「${p.label}」が ${FLOW_LIMITS.labelChars} 字を超えています`);
		if (chars(p.usually) > FLOW_LIMITS.usuallyChars) fail(`「${p.usually}」が ${FLOW_LIMITS.usuallyChars} 字を超えています`);
	}
	if (phases[0]!.from !== ids[0]) fail(`最初の段階は 1 番目のステップ「${ids[0]}」から始めます`);
	return phases;
}

/** 各段階の最初のステップの番号 (0 始まり) */
export function phaseStarts(phases: FlowPhase[], tour: TourJson): number[] {
	const ids = tour.steps.map((s) => s.id);
	return phases.map((p) => ids.indexOf(p.from));
}

/** ステップが属する段階の番号。はじめに (-1)・おわりに (total) など、ステップでなければ -1 */
export function phaseIndexOf(phases: FlowPhase[], tour: TourJson, stepIndex: number): number {
	if (stepIndex < 0 || stepIndex >= tour.steps.length) return -1;
	const starts = phaseStarts(phases, tour);
	let found = -1;
	starts.forEach((s, i) => {
		if (s <= stepIndex) found = i;
	});
	return found;
}

/** はじめに・おわりにで、帯の下の行に出す帯の使い方 */
export function flowHint(count: number, where: 'intro' | 'outro'): string {
	return where === 'intro' ? `この ${count} つの段階を順に体験します。段階を押すと、そこから見られます。` : '段階を押すと、そこから見直せます。';
}
