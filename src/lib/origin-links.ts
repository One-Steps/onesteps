import { lpPages } from '../config/lp-pages';

/**
 * LP から別のページ（デモギャラリー・お知らせ・お問い合わせ・資料ダウンロード）へ移るとき、
 * 「どの LP の、どの節から来たか」（?from=&at=）をリンクに付ける。
 * 移動先のページ（PageHeader）が、それを読んで、元の LP のヘッダーと「戻る」リンクを出す。
 */

/** 戻り先を引き継ぐ、移動先のページ */
export function isOriginTarget(pathname: string): boolean {
	return (
		pathname === '/demos' ||
		pathname.startsWith('/demos/') ||
		pathname === '/news' ||
		pathname.startsWith('/news/') ||
		pathname === '/contact' ||
		lpPages.some((lp) => lp.download === pathname)
	);
}

/** リンクに from と at を付ける（すでに付いているもの・外部サイトへのリンクは触らない）。 */
export function tagLink(a: HTMLAnchorElement, from: string, at?: string): void {
	const url = new URL(a.getAttribute('href') ?? '', location.href);
	if (url.origin !== location.origin || !isOriginTarget(url.pathname) || url.searchParams.has('from')) return;
	url.searchParams.set('from', from);
	if (at) url.searchParams.set('at', at);
	a.setAttribute('href', `${url.pathname}${url.search}${url.hash}`);
}

/**
 * セレクタに合うリンクすべてに付ける。あとから画面に出てくるリンク（デモの終わりの案内など）にも付ける。
 * at を返す関数を渡すと、リンクごとに節を決められる。
 */
export function tagLinks(selector: string, from: string, at: (a: HTMLAnchorElement) => string | undefined): void {
	const run = () => {
		for (const a of document.querySelectorAll<HTMLAnchorElement>(selector)) tagLink(a, from, at(a));
	};
	run();
	let queued = false;
	new MutationObserver(() => {
		if (queued) return;
		queued = true;
		requestAnimationFrame(() => {
			queued = false;
			run();
		});
	}).observe(document.body, { childList: true, subtree: true });
}
