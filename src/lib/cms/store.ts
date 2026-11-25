import { promises as fs } from 'node:fs';
import path from 'node:path';

/** ファイルごとの書き込み順序を保証する（同時保存でデータが壊れないように）。 */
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
	try {
		const raw = await fs.readFile(file, 'utf8');
		return JSON.parse(raw) as T;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return fallback();
		throw error;
	}
}

/** 一時ファイルに書いてから置き換える（途中で止まっても元のファイルは壊れない）。 */
async function writeJsonAtomic(file: string, data: unknown): Promise<void> {
	await fs.mkdir(path.dirname(file), { recursive: true });
	const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
	await fs.writeFile(tmp, JSON.stringify(data, null, '\t'), 'utf8');
	await fs.rename(tmp, file);
}

/**
 * 読み込み → 更新 → 保存 を1つの処理として順番に実行する。
 * `update` は新しい値を返す。第2要素を返すと、呼び出し元へ結果として渡せる。
 */
export function mutateJson<T, R = void>(
	file: string,
	fallback: () => T,
	update: (current: T) => { next: T; result: R } | Promise<{ next: T; result: R }>,
): Promise<R> {
	return enqueue(file, async () => {
		const current = await readJson(file, fallback);
		const { next, result } = await update(current);
		await writeJsonAtomic(file, next);
		return result;
	});
}

export function writeJson(file: string, data: unknown): Promise<void> {
	return enqueue(file, () => writeJsonAtomic(file, data));
}
