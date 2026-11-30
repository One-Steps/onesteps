// ツアーを取り込む前の確認 (scripts/import-tour.mjs から使う)。厳密な形式の検証はビルド時 (src/lib/tour/validate.ts) に行う

/** 動画 1 本の上限 */
export const MAX_CLIP_BYTES = 1.5 * 1024 * 1024;
/** ツアー 1 本の画像と動画の合計の上限 */
export const MAX_TOUR_BYTES = 8 * 1024 * 1024;

// サイト内のパスだけ (src/lib/tour/validate.ts の isInternalHref と同じ規則)
const INTERNAL_HREF = /^\/(?![\/\\])[^\s\\\x00-\x1f]*$/;
const IMAGE_NAME = /^\d{2}\.webp$/;

/**
 * tour.json とファイルの大きさから、取り込めない理由を返す (空なら取り込める)
 * @param {any} tour
 * @param {Record<string, number | undefined>} sizes ファイル名 → バイト数 (無いファイルは undefined)
 * @returns {string[]}
 */
export function importProblems(tour, sizes) {
	const problems = [];
	if (tour.version !== 1 && tour.version !== 2) problems.push(`対応していない形式の版です: ${tour.version}`);
	if (typeof tour.slug !== 'string' || !/^[a-z0-9-]+$/.test(tour.slug)) problems.push(`slug が正しくありません: ${tour.slug}`);
	for (const c of tour.outro?.ctas ?? []) {
		if (typeof c.href !== 'string' || !INTERNAL_HREF.test(c.href)) problems.push(`最後のボタンの行き先がサイト内ではありません: ${c.href}`);
	}
	let total = 0;
	const count = (name) => {
		const size = sizes[name];
		if (size === undefined) problems.push(`ファイルがありません: ${name}`);
		else total += size;
		return size;
	};
	for (const s of tour.steps ?? []) {
		if (!IMAGE_NAME.test(s.image ?? '')) {
			problems.push(`画像の名前が正しくありません: ${s.image}`);
			continue;
		}
		count(s.image);
		if (s.clip === undefined) continue;
		if (s.clip !== s.image.replace(/\.webp$/, '.mp4')) {
			problems.push(`動画の名前が正しくありません (画像と同じ番号の NN.mp4): ${s.clip}`);
			continue;
		}
		const size = count(s.clip);
		if (size !== undefined && size > MAX_CLIP_BYTES) problems.push(`動画が大きすぎます (${s.clip}: ${(size / 1024 / 1024).toFixed(2)}MB。1.5MB まで)`);
	}
	if (total > MAX_TOUR_BYTES) problems.push(`画像と動画の合計が大きすぎます (${(total / 1024 / 1024).toFixed(2)}MB。8MB まで)`);
	return problems;
}

/**
 * ffprobe -show_streams -of json の出力から、音声トラックがあるか
 * @param {string} ffprobeJson
 */
export function hasAudio(ffprobeJson) {
	const { streams = [] } = JSON.parse(ffprobeJson);
	return streams.some((s) => s.codec_type === 'audio');
}
