/** 入力値の確認に使う共通の関数。 */

export function str(form: FormData, name: string): string {
	const v = form.get(name);
	return typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : '';
}

export function isValidDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const d = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** 画像などの URL。自サイトのアップロード先か、https の外部 URL だけ許可。 */
export function isAssetUrl(value: string): boolean {
	return value === '' || /^\/uploads\/[\w./-]+$/.test(value) || /^https:\/\/[^\s]+$/.test(value);
}

/** リンク先 URL。https / http / サイト内 / ページ内 / メールのみ許可（javascript: などは不可）。 */
export function isLinkUrl(value: string): boolean {
	return value === '' || /^(https?:\/\/[^\s]+|\/[^\s]*|#[^\s]*|mailto:[^\s]+)$/.test(value);
}

export function randomId(length = 8): string {
	const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
	const bytes = crypto.getRandomValues(new Uint8Array(length));
	return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}
