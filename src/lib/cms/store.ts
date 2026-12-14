import path from 'node:path';
import { storage } from './storage';

/** FILES の絶対パスから、保存先での名前（news.json など）を決める。 */
const keyOf = (file: string): string => path.basename(file);

/** 同じプロセス内での書き込み順序を保証する（同時保存でデータが壊れないように）。 */
const queues = new Map<string, Promise<unknown>>();

function enqueue<T>(key: string, task: () => Promise<T>): Promise<T> {
	const previous = queues.get(key) ?? Promise.resolve();
	const run = previous.catch(() => undefined).then(task);
	queues.set(
		key,
		run.catch(() => undefined),
	);
	return run;
}

export async function readJson<T>(file: string, fallback: () => T): Promise<T> {
	const entry = await storage().readText(keyOf(file));
	return entry ? (JSON.parse(entry.text) as T) : fallback();
}

const serialize = (data: unknown) => JSON.stringify(data, null, '\t');

/** 他の処理と同時に更新が重なったときに読み直す最大回数。 */
const MAX_ATTEMPTS = 8;

/**
 * 読み込み → 更新 → 保存 を1つの処理として実行する。
 * `update` は新しい値を返す。第2要素を返すと、呼び出し元へ結果として渡せる。
 *
 * Vercel のように複数のサーバーが同時に動く環境では、読んだ時点の版を添えて保存し、
 * 他で先に更新されていたら読み直してやり直す。そのため `update` は複数回呼ばれることがある
 * （現在の値だけから次の値を作る処理にしておく）。
 */
export function mutateJson<T, R = void>(
	file: string,
	fallback: () => T,
	update: (current: T) => { next: T; result: R } | Promise<{ next: T; result: R }>,
): Promise<R> {
	const key = keyOf(file);
	return enqueue(key, async () => {
		const backend = storage();
		for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
			const entry = await backend.readText(key);
			const current = entry ? (JSON.parse(entry.text) as T) : fallback();
			const { next, result } = await update(current);
			const written = await backend.writeText(key, serialize(next), entry ? entry.version : null);
			if (written === 'ok') return result;
			// 他のサーバーが先に更新した。少し待ってから最新を読み直す
			await new Promise((resolve) => setTimeout(resolve, 30 + Math.random() * 90 * (attempt + 1)));
		}
		throw new Error(`${key} の保存が他の更新と重なって完了できませんでした。もう一度お試しください。`);
	});
}

/** 内容をそのまま上書きする（読み込みを伴わない保存）。 */
export function writeJson(file: string, data: unknown): Promise<void> {
	return mutateJson<unknown, void>(file, () => null, () => ({ next: data, result: undefined }));
}
