/**
 * 保存・削除のあとに画面上部へ出すメッセージ。
 * URL には短い種類名（?msg=saved）だけを載せ、文言はここで決める。
 */
const MESSAGES: Record<string, { type: 'success' | 'error'; text: (n: number) => string }> = {
	saved: { type: 'success', text: () => '保存しました。' },
	created: { type: 'success', text: () => '作成しました。' },
	deleted: { type: 'success', text: (n) => (n > 1 ? `${n}件を削除しました。` : '削除しました。') },
	published: { type: 'success', text: (n) => `${n}件を公開にしました。` },
	drafted: { type: 'success', text: (n) => `${n}件を下書きに戻しました。` },
	duplicated: { type: 'success', text: () => '複製しました（下書きとして保存されています）。' },
	uploaded: { type: 'success', text: (n) => `${n}件をアップロードしました。` },
	moved: { type: 'success', text: () => '並び順を変更しました。' },
	password: { type: 'success', text: () => 'パスワードを変更しました。' },
	nothing: { type: 'error', text: () => '対象が選択されていません。' },
	missing: { type: 'error', text: () => '対象が見つかりませんでした。' },
};

export function flashFrom(url: URL): { type: 'success' | 'error'; text: string } | null {
	const key = url.searchParams.get('msg');
	if (!key || !Object.hasOwn(MESSAGES, key)) return null;
	const n = Math.max(0, Math.min(9999, Number(url.searchParams.get('n')) || 1));
	const entry = MESSAGES[key];
	return { type: entry.type, text: entry.text(n) };
}

/** 現在のページから別のメッセージ付き URL を作る。 */
export function withFlash(path: string, msg: string, n?: number): string {
	const params = new URLSearchParams({ msg });
	if (n !== undefined) params.set('n', String(n));
	return `${path}${path.includes('?') ? '&' : '?'}${params}`;
}
