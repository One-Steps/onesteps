import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { env } from './env';
import { FILES } from './paths';
import { storage } from './storage';
import { mutateJson, readJson } from './store';

export const SESSION_COOKIE = 'kanri_session';
/** ログインの有効時間（12時間）。 */
export const SESSION_SECONDS = 60 * 60 * 12;
export const MIN_PASSWORD_LENGTH = 10;

interface AuthFile {
	/** scrypt$<salt>$<hash>。管理画面でパスワードを変更すると保存される。 */
	hash?: string;
	/** パスワード変更のたびに増やし、古いログインを無効にする。 */
	version: number;
}

const readAuth = () => readJson<AuthFile>(FILES.auth, () => ({ version: 1 }));

/* ------------------------------------------------------------------ パスワード */

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		scrypt(password, salt, 64, (error, key) => (error ? reject(error) : resolve(key)));
	});
}

async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(16);
	const key = await scryptAsync(password, salt);
	return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

async function verifyHash(password: string, stored: string): Promise<boolean> {
	const [scheme, saltHex, keyHex] = stored.split('$');
	if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
	const expected = Buffer.from(keyHex, 'hex');
	const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'));
	return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function sha256(value: string): Buffer {
	return createHash('sha256').update(value).digest();
}

/** パスワードが設定済みか（管理画面で変更済み、または環境変数 ADMIN_PASSWORD）。 */
export async function isPasswordConfigured(): Promise<boolean> {
	const auth = await readAuth();
	return Boolean(auth.hash || env('ADMIN_PASSWORD'));
}

/** 管理画面でパスワードを変更していない（環境変数の初期パスワードのまま）か。 */
export async function isUsingInitialPassword(): Promise<boolean> {
	const auth = await readAuth();
	return !auth.hash;
}

export async function verifyPassword(password: string): Promise<boolean> {
	const auth = await readAuth();
	if (auth.hash) return verifyHash(password, auth.hash);
	const initial = env('ADMIN_PASSWORD');
	if (!initial) return false;
	return timingSafeEqual(sha256(password), sha256(initial));
}

export async function changePassword(newPassword: string): Promise<void> {
	const hash = await hashPassword(newPassword);
	await mutateJson<AuthFile, void>(FILES.auth, () => ({ version: 1 }), (auth) => ({
		next: { hash, version: auth.version + 1 },
		result: undefined,
	}));
}

/* ------------------------------------------------------------------ セッション */

let cachedSecret: Buffer | undefined;

async function getSecret(): Promise<Buffer> {
	if (cachedSecret) return cachedSecret;
	const configured = env('ADMIN_SESSION_SECRET');
	if (configured) {
		cachedSecret = Buffer.from(configured);
		return cachedSecret;
	}
	// 環境変数がないときは、保存先に自動作成した鍵を使う（なければ作る）
	const backend = storage();
	for (let attempt = 0; attempt < 5; attempt++) {
		const existing = await backend.readText('secret.key');
		const hex = existing?.text.trim();
		if (hex && /^[0-9a-f]{64}$/.test(hex)) {
			cachedSecret = Buffer.from(hex, 'hex');
			return cachedSecret;
		}
		// 他のサーバーが同時に作った場合は 'conflict' になるので、読み直してそれを使う
		await backend.writeText('secret.key', randomBytes(32).toString('hex'), existing ? existing.version : null);
	}
	throw new Error('セッション用の鍵を準備できませんでした。ADMIN_SESSION_SECRET を設定してください。');
}

async function sign(payload: string): Promise<string> {
	return createHmac('sha256', await getSecret()).update(payload).digest('base64url');
}

export async function createSession(): Promise<string> {
	const auth = await readAuth();
	const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
	const payload = `${expires}.${auth.version}`;
	return `${payload}.${await sign(payload)}`;
}

export async function verifySession(token: string | undefined): Promise<boolean> {
	if (!token) return false;
	const parts = token.split('.');
	if (parts.length !== 3) return false;
	const [expires, version, signature] = parts;
	const expected = await sign(`${expires}.${version}`);
	const a = Buffer.from(signature);
	const b = Buffer.from(expected);
	if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
	if (Number(expires) < Date.now() / 1000) return false;
	const auth = await readAuth();
	return Number(version) === auth.version;
}

/* ------------------------------------------------------------------ ログイン試行の制限 */

const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; lockedUntil: number }>();

/** ロック中なら、あと何分で解除されるかを返す。 */
export function lockMinutes(key: string): number {
	const entry = attempts.get(key);
	if (!entry || entry.lockedUntil <= Date.now()) return 0;
	return Math.ceil((entry.lockedUntil - Date.now()) / 60000);
}

export function recordFailure(key: string): void {
	const entry = attempts.get(key) ?? { count: 0, lockedUntil: 0 };
	if (entry.lockedUntil && entry.lockedUntil <= Date.now()) {
		entry.count = 0;
		entry.lockedUntil = 0;
	}
	entry.count++;
	if (entry.count >= MAX_ATTEMPTS) entry.lockedUntil = Date.now() + LOCK_MS;
	attempts.set(key, entry);
}

export function clearFailures(key: string): void {
	attempts.delete(key);
}
