import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Vercel Blob の「版（etag）が合うときだけ上書きできる」動きを再現した偽物。 */
class FakePreconditionError extends Error {}
const objects = new Map<string, { body: Uint8Array; etag: string; contentType: string }>();
let counter = 0;

const toBytes = async (body: unknown): Promise<Uint8Array> => {
	if (typeof body === 'string') return new TextEncoder().encode(body);
	if (body instanceof Uint8Array) return body;
	return new Uint8Array(await new Response(body as BodyInit).arrayBuffer());
};

vi.mock('@vercel/blob', () => ({
	BlobPreconditionFailedError: FakePreconditionError,
	get: vi.fn(async (pathname: string) => {
		const found = objects.get(pathname);
		if (!found) return null;
		return {
			statusCode: 200,
			stream: new Response(found.body as BodyInit).body,
			headers: new Headers(),
			// 本物と同じく、圧縮して配信される大きさのデータでは弱い形式 W/"..." の etag が返る
			blob: { etag: `W/${found.etag}`, size: found.body.length, contentType: found.contentType },
		};
	}),
	put: vi.fn(async (pathname: string, body: unknown, options: { allowOverwrite?: boolean; ifMatch?: string; contentType?: string }) => {
		// 実際の通信と同じように、非同期の隙間で他の処理が割り込めるようにする
		await new Promise((resolve) => setTimeout(resolve, Math.random() * 3));
		const bytes = await toBytes(body);
		// 版の確認と書き込みは、本物の保存先では分けられない1回の操作
		const existing = objects.get(pathname);
		if (existing && !options.allowOverwrite) throw new Error('This blob already exists');
		if (options.ifMatch !== undefined && existing?.etag !== options.ifMatch) throw new FakePreconditionError();
		objects.set(pathname, { body: bytes, etag: `"etag-${++counter}"`, contentType: options.contentType ?? '' });
		return { pathname };
	}),
	del: vi.fn(async (pathname: string) => {
		objects.delete(pathname);
	}),
}));

async function loadFresh() {
	vi.resetModules();
	return import('./store');
}

describe('Vercel Blob を保存先にしたとき', () => {
	beforeEach(() => {
		objects.clear();
		vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'test-token');
	});
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it('無ければ初期値を返し、保存した内容を読み出せる', async () => {
		const { readJson, mutateJson } = await loadFresh();
		expect(await readJson('/x/news.json', () => ['初期'])).toEqual(['初期']);
		await mutateJson<string[]>('/x/news.json', () => [], (current) => ({ next: [...current, 'a'], result: undefined }));
		expect(await readJson('/x/news.json', () => [])).toEqual(['a']);
		expect(objects.has('data/news.json')).toBe(true);
	});

	it('複数のサーバーが同時に更新しても、どの更新も失われない', async () => {
		// モジュールを別々に読み込む = 別々のサーバー（同じ保存先を共有）
		const servers = [await loadFresh(), await loadFresh(), await loadFresh()];
		const jobs: Promise<void>[] = [];
		for (let i = 0; i < 24; i++) {
			const server = servers[i % servers.length];
			jobs.push(
				server.mutateJson<number[]>('/x/inquiries.json', () => [], (current) => ({
					next: [...current, i],
					result: undefined,
				})),
			);
		}
		await Promise.all(jobs);
		const stored = await servers[0].readJson<number[]>('/x/inquiries.json', () => []);
		expect([...stored].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i));
	});

	it('update に渡る値は毎回最新で、結果を呼び出し元へ返せる', async () => {
		const { mutateJson } = await loadFresh();
		const result = await mutateJson<{ n: number }, number>('/x/counter.json', () => ({ n: 0 }), (current) => ({
			next: { n: current.n + 1 },
			result: current.n + 1,
		}));
		expect(result).toBe(1);
	});
});

describe('アップロードの保存先', () => {
	beforeEach(() => {
		objects.clear();
		vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'test-token');
	});
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it('書いたファイルを読み出し、消せる', async () => {
		vi.resetModules();
		const { storage } = await import('./storage');
		const backend = storage();
		expect(backend.kind).toBe('blob');
		await backend.writeFile('2026/12/a.png', Buffer.from('png'), 'image/png');
		expect(objects.has('uploads/2026/12/a.png')).toBe(true);
		const read = await backend.readFile('2026/12/a.png');
		expect(read && (await new Response(read.body as BodyInit).text())).toBe('png');
		await backend.removeFile('2026/12/a.png');
		expect(await backend.readFile('2026/12/a.png')).toBeNull();
	});

	it('保存先の外に出るパスは受け付けない', async () => {
		vi.resetModules();
		const { storage, safeRelative } = await import('./storage');
		expect(safeRelative('../secret')).toBeNull();
		expect(safeRelative('a/../../b')).toBeNull();
		expect(safeRelative('a//b')).toBeNull();
		expect(safeRelative('a\\b')).toBeNull();
		expect(safeRelative('2026/12/a.png')).toBe('2026/12/a.png');
		expect(await storage().readFile('../data/news.json')).toBeNull();
	});
});

describe('Vercel で保存先が未接続のとき', () => {
	it('閲覧は初期値で動き、書き込みは分かりやすいエラーになる', async () => {
		vi.stubEnv('BLOB_READ_WRITE_TOKEN', '');
		vi.stubEnv('VERCEL', '1');
		try {
			const { readJson, mutateJson } = await loadFresh();
			expect(await readJson('/x/news.json', () => ['初期'])).toEqual(['初期']);
			await expect(
				mutateJson<string[]>('/x/news.json', () => [], (current) => ({ next: current, result: undefined })),
			).rejects.toThrow('保存先が設定されていません');
		} finally {
			vi.unstubAllEnvs();
		}
	});
});
