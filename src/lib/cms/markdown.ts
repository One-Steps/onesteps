import { Marked } from 'marked';

/**
 * お知らせ本文（Markdown）を、安全な HTML に変換する。
 * - 本文に書かれた生の HTML タグは無効化して、文字として表示する。
 * - リンクと画像の URL は http(s)・メール・サイト内のものだけ許可（javascript: などは無効）。
 * - 見出しは h2〜h4 に揃える（ページ本来のタイトルが h1 のため）。
 */
const escapeHtml = (value: string) =>
	value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function safeUrl(href: string): string | null {
	const url = href.trim();
	if (/^(https?:\/\/|mailto:|tel:)/i.test(url)) return url;
	if (/^(\/(?!\/)|#)/.test(url)) return url;
	return null;
}

const marked = new Marked({ gfm: true, breaks: true });

marked.use({
	renderer: {
		html({ text }) {
			return escapeHtml(text);
		},
		heading({ tokens, depth }) {
			const level = Math.min(Math.max(depth, 2), 4);
			return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
		},
		link({ href, title, tokens }) {
			const inner = this.parser.parseInline(tokens);
			const url = safeUrl(href);
			if (!url) return inner;
			const external = /^https?:\/\//i.test(url);
			const attrs = [
				`href="${escapeHtml(url)}"`,
				title ? `title="${escapeHtml(title)}"` : '',
				external ? 'target="_blank" rel="noopener noreferrer"' : '',
			]
				.filter(Boolean)
				.join(' ');
			return `<a ${attrs}>${inner}</a>`;
		},
		image({ href, title, text }) {
			const url = safeUrl(href);
			if (!url) return escapeHtml(text);
			return `<img src="${escapeHtml(url)}" alt="${escapeHtml(text)}"${title ? ` title="${escapeHtml(title)}"` : ''} loading="lazy" decoding="async">`;
		},
	},
});

export function renderMarkdown(source: string): string {
	return marked.parse(source, { async: false });
}
