import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let dir = '';

beforeEach(async () => {
	dir = await mkdtemp(join(tmpdir(), 'media-'));
	vi.resetModules();
	vi.stubEnv('DATA_DIR', dir);
	vi.stubEnv('BLOB_READ_WRITE_TOKEN', '');
});

afterEach(async () => {
	vi.unstubAllEnvs();
	await rm(dir, { recursive: true, force: true });
});

describe('アップロードの保存・配信・削除（一時フォルダ上）', () => {
	it('画像を保存するとサムネイルもでき、保存先から読み出せ、削除すると両方消える', async () => {
		const media = await import('./media');
		const { storage } = await import('./storage');
		const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#3433c2' } }).png().toBuffer();

		const saved = await media.saveUpload(new File([new Uint8Array(png)], 'ロゴ logo.png'));
		expect(saved.ok).toBe(true);
		if (!saved.ok) return;
		expect(saved.item.url.startsWith('/uploads/')).toBe(true);
		expect(saved.item.thumb.startsWith('/uploads/_thumbs/')).toBe(true);

		const original = await storage().readFile(saved.item.file);
		expect(original?.size).toBeGreaterThan(0);
		expect(await storage().readFile(saved.item.thumb.slice('/uploads/'.length))).not.toBeNull();
		expect((await media.listMedia()).map((m) => m.id)).toContain(saved.item.id);

		expect(await media.deleteMedia(saved.item.id)).toBe(true);
		expect(await storage().readFile(saved.item.file)).toBeNull();
		expect(await storage().readFile(saved.item.thumb.slice('/uploads/'.length))).toBeNull();
		expect(await media.listMedia()).toEqual([]);
	});

	it('中身が拡張子と合わないファイルは受け付けない', async () => {
		const media = await import('./media');
		const fake = await media.saveUpload(new File([new Uint8Array([1, 2, 3, 4])], 'fake.pdf'));
		expect(fake.ok).toBe(false);
		const notImage = await media.saveUpload(new File([new Uint8Array([1, 2, 3, 4])], 'fake.png'));
		expect(notImage.ok).toBe(false);
	});

	it('一時ファイルの場所は決まった形だけを受け付ける', async () => {
		const { TEMP_UPLOAD_PATTERN } = await import('./media');
		const id = '123e4567-e89b-12d3-a456-426614174000';
		expect(TEMP_UPLOAD_PATTERN.test(`tmp/${id}/upload.pdf`)).toBe(true);
		expect(TEMP_UPLOAD_PATTERN.test(`data/news.json`)).toBe(false);
		expect(TEMP_UPLOAD_PATTERN.test(`tmp/${id}/../../data/news.json`)).toBe(false);
		expect(TEMP_UPLOAD_PATTERN.test(`uploads/${id}/upload.pdf`)).toBe(false);
	});
});
