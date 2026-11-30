import { TOUR_LIMITS as L, type TourJson } from './types';

/**
 * サイト内のパスだけを許す (外部 URL、// で始まるプロトコル相対 URL、javascript: を通さない)。
 * ブラウザは \ を / と読み、タブや改行を捨てるので、/\evil や /<タブ>/evil も外部サイトへの抜け道として拒否する
 */
const INTERNAL_HREF = /^\/(?![\/\\])[^\s\\\x00-\x1f]*$/;
export function isInternalHref(href: string): boolean {
	return INTERNAL_HREF.test(href);
}

const IMAGE_NAME = /^\d{2}\.webp$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const chars = (s: string) => [...s].length;

/** 文字列の配列で、件数と 1 件の字数が上限以内か。undefined は通す */
function checkTexts(v: unknown, name: string, max: number, maxChars: number) {
	if (v === undefined) return;
	if (!Array.isArray(v) || v.length > max) throw new Error(`${name} は ${max} 件までの配列にしてください`);
	for (const s of v) {
		if (typeof s !== 'string' || chars(s) > maxChars) throw new Error(`${name} の各項目は ${maxChars} 字までの文字列にしてください`);
	}
}

/** v2 で足した項目を確かめる。v1 にあれば拒否 */
function checkV2(data: Record<string, unknown>, steps: Record<string, unknown>[]) {
	const intro = isObject(data.intro) ? data.intro : {};
	const outro = data.outro as Record<string, unknown>;
	const hasV2 =
		intro.problems !== undefined ||
		outro.results !== undefined ||
		outro.alsoFor !== undefined ||
		steps.some((s) => s.working !== undefined || s.clip !== undefined);
	if (data.version === 1) {
		if (hasV2) throw new Error('version 1 のツアーに version 2 の項目があります');
		return;
	}
	checkTexts(intro.problems, '困りごと (intro.problems)', L.problems, L.problemChars);
	checkTexts(outro.alsoFor, 'ほかの業務 (outro.alsoFor)', L.alsoFor, L.alsoForChars);
	const results = outro.results;
	if (results !== undefined) {
		if (!Array.isArray(results) || results.length > L.results) throw new Error(`変わったこと (outro.results) は ${L.results} 件までの配列にしてください`);
		for (const r of results) {
			const ok = isObject(r) && [r.label, r.before, r.after].every((v) => typeof v === 'string' && chars(v) <= L.resultChars);
			if (!ok) throw new Error(`変わったこと (outro.results) の label・before・after は ${L.resultChars} 字までの文字列にしてください`);
		}
	}
	steps.forEach((s, i) => {
		const w = s.working;
		if (w !== undefined) {
			const ok =
				isObject(w) &&
				typeof w.label === 'string' &&
				chars(w.label) <= L.workingChars &&
				typeof w.ms === 'number' &&
				w.ms >= L.workingMinMs &&
				w.ms <= L.workingMaxMs;
			if (!ok) throw new Error(`ステップ ${String(s.id)} の処理中の演出は、${L.workingChars} 字までの label と ${L.workingMinMs}〜${L.workingMaxMs} の ms にしてください`);
		}
		if (s.clip === undefined) return;
		if (w !== undefined) throw new Error(`ステップ ${String(s.id)} に処理中の演出と動画の両方があります`);
		if (i === steps.length - 1) throw new Error('最後のステップに動画は置けません');
		const expected = String(s.image).replace(/\.webp$/, '.mp4');
		if (s.clip !== expected) throw new Error(`ステップ ${String(s.id)} の動画の名前は ${expected} にしてください`);
	});
}

/** 取り込んだ tour.json を確かめる。不正なら Error */
export function validateTour(data: unknown): TourJson {
	if (!isObject(data)) throw new Error('ツアーの形式が正しくありません');
	if (data.version !== 1 && data.version !== 2) throw new Error(`対応していない形式の版です: ${String(data.version)}`);
	if (typeof data.slug !== 'string' || typeof data.title !== 'string') throw new Error('slug と title が必要です');
	const viewport = data.viewport;
	if (!isObject(viewport) || typeof viewport.width !== 'number' || typeof viewport.height !== 'number') {
		throw new Error('viewport が必要です');
	}
	if (!Array.isArray(data.steps) || data.steps.length === 0) throw new Error('ステップがありません');
	for (const s of data.steps) {
		if (!isObject(s) || typeof s.id !== 'string' || typeof s.body !== 'string') throw new Error('ステップの形式が正しくありません');
		if (typeof s.image !== 'string' || !IMAGE_NAME.test(s.image)) throw new Error(`ステップ ${s.id} の画像の名前が正しくありません`);
	}
	const outro = data.outro;
	if (!isObject(outro) || !Array.isArray(outro.ctas)) throw new Error('outro が必要です');
	for (const c of outro.ctas) {
		if (!isObject(c) || typeof c.href !== 'string' || !isInternalHref(c.href)) {
			throw new Error(`最後のボタンの行き先はサイト内のパスにしてください: ${isObject(c) ? String(c.href) : ''}`);
		}
	}
	checkV2(data, data.steps as Record<string, unknown>[]);
	return data as TourJson;
}
