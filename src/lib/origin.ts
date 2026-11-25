/** 別サイトから送られたリクエスト（CSRF）かどうか。Origin ヘッダーが付いていれば、自サイトと一致するか確認する。 */
export function isCrossSite(request: Request, url: URL): boolean {
	const origin = request.headers.get('origin');
	if (!origin) return false;
	let originHost: string;
	try {
		originHost = new URL(origin).host;
	} catch {
		return true;
	}
	const allowed = [url.host, request.headers.get('host'), request.headers.get('x-forwarded-host')];
	return !allowed.includes(originHost);
}
