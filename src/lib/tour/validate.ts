import type { TourJson } from './types';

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

/** 取り込んだ tour.json を確かめる。不正なら Error */
export function validateTour(data: unknown): TourJson {
	if (!isObject(data)) throw new Error('ツアーの形式が正しくありません');
	if (data.version !== 1) throw new Error(`対応していない形式の版です: ${String(data.version)}`);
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
	return data as TourJson;
}
