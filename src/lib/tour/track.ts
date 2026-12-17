/**
 * ツアー内の操作を、管理画面のアクセス解析に数えてもらう (ブラウザ側)。
 * 送るのは「どのデモの、どの操作か」と「このタブで初めてか」だけ。Cookie は使わない (初めてかの判定は sessionStorage)。
 * 数える側は src/pages/api/track.ts と src/lib/cms/analytics.ts
 */

/** 操作の名前: step:N (N 番目のステップが表示された。0 始まり) / complete (最後の画面まで進んだ) / cta (相談などを押した) / restart (最初に戻った) */
export type TourEvent = `step:${number}` | 'complete' | 'cta' | 'restart';

export function trackTour(slug: string, event: TourEvent): void {
	try {
		const key = `tour:${slug}:${event}`;
		const seen = `os_ev:${key}`;
		const first = !sessionStorage.getItem(seen);
		sessionStorage.setItem(seen, '1');
		const body = JSON.stringify({ e: key, n: first });
		if (navigator.sendBeacon) navigator.sendBeacon('/api/track', new Blob([body], { type: 'text/plain' }));
		else fetch('/api/track', { method: 'POST', body, headers: { 'Content-Type': 'text/plain' }, keepalive: true });
	} catch {
		// 数えられなくても、ツアーの再生は止めない
	}
}
