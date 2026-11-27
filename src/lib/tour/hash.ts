/** URL の #step-n とステップの番号 (0 始まり) の変換。共有した URL で途中から開けるようにする */

const STEP_HASH = /^#step-(\d+)$/;

/** '#step-3' → 2。形式が違う・範囲外なら最初のステップ (0) */
export function parseStepHash(hash: string, count: number): number {
	const m = STEP_HASH.exec(hash);
	if (!m) return 0;
	const n = Number(m[1]);
	return n >= 1 && n <= count ? n - 1 : 0;
}

export function stepHash(index: number): string {
	return `#step-${index + 1}`;
}
