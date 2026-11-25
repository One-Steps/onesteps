/**
 * 環境変数を読む。
 * 本番（Node で起動）では process.env、開発中は .env ファイルの値（import.meta.env）から取得する。
 * パスワードなどがビルド結果に埋め込まれないよう、名前は動的に指定して読み出す。
 */
export function env(name: string): string | undefined {
	const fromProcess = process.env[name];
	if (fromProcess) return fromProcess;
	const fromMeta = (import.meta.env as Record<string, string | undefined>)[name];
	return fromMeta || undefined;
}
