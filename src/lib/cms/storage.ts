import { promises as fs } from 'node:fs';
import path from 'node:path';
import { env } from './env';
import { DATA_DIR, UPLOAD_DIR } from './paths';

/**
 * 管理画面のデータ（JSON）とアップロードファイルの保存先。
 *
 * - 自分のサーバー／開発中：`DATA_DIR` のフォルダに保存（file）
 * - Vercel：Vercel Blob（非公開）に保存（blob）。環境変数 BLOB_READ_WRITE_TOKEN があると自動で切り替わる。
 *
 * どちらでも同じ呼び出し方で使えるよう、ここで差を吸収する。
 */

export interface TextEntry {
	text: string;
	/** 読み出した時点の版。書き込み時に渡すと、その間に他で更新されていないか確認できる。 */
	version: string;
}

export interface StoredFile {
	body: Uint8Array | ReadableStream<Uint8Array>;
	size?: number;
}

export interface Backend {
	readonly kind: 'file' | 'blob' | 'unconfigured';
	readText(key: string): Promise<TextEntry | null>;
	/** expected が null のときは「まだ存在しないはず」。他で更新されていたら 'conflict' を返す。 */
	writeText(key: string, text: string, expected: string | null): Promise<'ok' | 'conflict'>;
	readFile(relative: string): Promise<StoredFile | null>;
	writeFile(relative: string, data: Buffer, contentType: string): Promise<void>;
	removeFile(relative: string): Promise<void>;
}

export class StorageNotConfiguredError extends Error {
	constructor() {
		super(
			'保存先が設定されていません。Vercel の Storage で Blob（Private）を作成し、このプロジェクトに接続してください（BLOB_READ_WRITE_TOKEN）。',
		);
		this.name = 'StorageNotConfiguredError';
	}
}

/** アップロードの相対パスを検査する。`..` や不正な文字があれば null。 */
export function safeRelative(relative: string): string | null {
	if (!relative || relative.includes('\0') || relative.includes('\\')) return null;
	const parts = relative.split('/');
	if (parts.some((part) => part === '' || part === '.' || part === '..')) return null;
	return parts.join('/');
}

/* ------------------------------------------------------------------ ファイル（開発・自前サーバー） */

const fileBackend: Backend = {
	kind: 'file',
	async readText(key) {
		try {
			return { text: await fs.readFile(path.join(DATA_DIR, key), 'utf8'), version: 'file' };
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
			throw error;
		}
	},
	async writeText(key, text) {
		// 一時ファイルに書いてから置き換える（途中で止まっても元のファイルは壊れない）
		const file = path.join(DATA_DIR, key);
		await fs.mkdir(path.dirname(file), { recursive: true });
		const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
		await fs.writeFile(tmp, text, { encoding: 'utf8', mode: 0o600 });
		await fs.rename(tmp, file);
		return 'ok';
	},
	async readFile(relative) {
		const safe = safeRelative(relative);
		if (!safe) return null;
		try {
			const data = await fs.readFile(path.join(UPLOAD_DIR, safe));
			return { body: new Uint8Array(data), size: data.length };
		} catch {
			return null;
		}
	},
	async writeFile(relative, data) {
		const safe = safeRelative(relative);
		if (!safe) throw new Error('invalid path');
		const file = path.join(UPLOAD_DIR, safe);
		await fs.mkdir(path.dirname(file), { recursive: true });
		await fs.writeFile(file, data);
	},
	async removeFile(relative) {
		const safe = safeRelative(relative);
		if (safe) await fs.rm(path.join(UPLOAD_DIR, safe), { force: true });
	},
};

/* ------------------------------------------------------------------ Vercel Blob */

const DATA_PREFIX = 'data/';
export const UPLOAD_PREFIX = 'uploads/';

/**
 * get() が返す etag は、圧縮して配信されるとき（データが数KBを超えると）弱い形式 `W/"..."` になる。
 * 条件付き保存（ifMatch）は強い形式 `"..."` でないと一致しないため、W/ を外して引用符つきにそろえる。
 */
export function normalizeEtag(etag: string): string {
	const bare = etag.trim().replace(/^W\//, '');
	return bare.startsWith('"') ? bare : `"${bare}"`;
}

function isAlreadyExists(error: unknown, blob: typeof import('@vercel/blob')): boolean {
	if (error instanceof blob.BlobPreconditionFailedError) return true;
	return error instanceof Error && /already exist/i.test(error.message);
}

const blobBackend: Backend = {
	kind: 'blob',
	async readText(key) {
		const { get } = await import('@vercel/blob');
		// 管理画面の保存直後でも最新が見えるよう、キャッシュは使わない
		const result = await get(DATA_PREFIX + key, { access: 'private', useCache: false });
		if (!result || result.statusCode !== 200) return null;
		return { text: await new Response(result.stream).text(), version: normalizeEtag(result.blob.etag) };
	},
	async writeText(key, text, expected) {
		const blob = await import('@vercel/blob');
		try {
			await blob.put(DATA_PREFIX + key, text, {
				access: 'private',
				contentType: 'application/json; charset=utf-8',
				addRandomSuffix: false,
				allowOverwrite: expected !== null,
				...(expected !== null ? { ifMatch: expected } : {}),
			});
			return 'ok';
		} catch (error) {
			if (isAlreadyExists(error, blob)) return 'conflict';
			throw error;
		}
	},
	async readFile(relative) {
		const safe = safeRelative(relative);
		if (!safe) return null;
		const { get } = await import('@vercel/blob');
		const result = await get(UPLOAD_PREFIX + safe, { access: 'private' });
		if (!result || result.statusCode !== 200) return null;
		return { body: result.stream, size: result.blob.size };
	},
	async writeFile(relative, data, contentType) {
		const safe = safeRelative(relative);
		if (!safe) throw new Error('invalid path');
		const { put } = await import('@vercel/blob');
		await put(UPLOAD_PREFIX + safe, data, {
			access: 'private',
			contentType,
			addRandomSuffix: false,
			allowOverwrite: true,
		});
	},
	async removeFile(relative) {
		const safe = safeRelative(relative);
		if (!safe) return;
		const { del } = await import('@vercel/blob');
		await del(UPLOAD_PREFIX + safe);
	},
};

/* ------------------------------------------------------------------ 未設定（Vercel で Blob 未接続） */

/** Vercel 上で保存先が未接続のとき。閲覧はできるが、書き込みは分かりやすいエラーにする。 */
const unconfiguredBackend: Backend = {
	kind: 'unconfigured',
	readText: async () => null,
	writeText: async () => {
		throw new StorageNotConfiguredError();
	},
	readFile: async () => null,
	writeFile: async () => {
		throw new StorageNotConfiguredError();
	},
	removeFile: async () => {
		throw new StorageNotConfiguredError();
	},
};

export function storage(): Backend {
	if (env('BLOB_READ_WRITE_TOKEN')) return blobBackend;
	if (process.env.VERCEL) return unconfiguredBackend;
	return fileBackend;
}

/** ブラウザから Blob へ直接アップロードできるか（Vercel の 4.5MB 制限を避けるため）。 */
export function supportsDirectUpload(): boolean {
	return storage().kind === 'blob';
}
