import { promises as fs } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { FILES, UPLOAD_DIR, UPLOAD_URL_PREFIX } from './paths';
import { mutateJson, readJson } from './store';
import type { DownloadItem, MediaItem, NewsPost } from './types';
import { randomId } from './validators';

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_FILE_BYTES = 30 * 1024 * 1024;
/** 画像は長辺がこれを超えたら縮小して保存する（表示が速くなる）。 */
const MAX_IMAGE_EDGE = 2400;

const IMAGE_TYPES: Record<string, { ext: string; mime: string }> = {
	jpeg: { ext: 'jpg', mime: 'image/jpeg' },
	png: { ext: 'png', mime: 'image/png' },
	webp: { ext: 'webp', mime: 'image/webp' },
	gif: { ext: 'gif', mime: 'image/gif' },
	avif: { ext: 'avif', mime: 'image/avif' },
};

const FILE_TYPES: Record<string, { mime: string; signature: 'pdf' | 'zip' | 'ole' }> = {
	pdf: { mime: 'application/pdf', signature: 'pdf' },
	docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', signature: 'zip' },
	xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', signature: 'zip' },
	pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', signature: 'zip' },
	zip: { mime: 'application/zip', signature: 'zip' },
	doc: { mime: 'application/msword', signature: 'ole' },
	xls: { mime: 'application/vnd.ms-excel', signature: 'ole' },
	ppt: { mime: 'application/vnd.ms-powerpoint', signature: 'ole' },
};

export const ACCEPT_ATTRIBUTE = '.jpg,.jpeg,.png,.webp,.gif,.avif,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip';
export const ALLOWED_LABEL = '画像（JPG・PNG・WebP・GIF・AVIF）／資料（PDF・Word・Excel・PowerPoint・ZIP）';

function hasSignature(buf: Buffer, kind: 'pdf' | 'zip' | 'ole'): boolean {
	if (kind === 'pdf') return buf.subarray(0, 5).toString('latin1') === '%PDF-';
	if (kind === 'zip') return buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
	return buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
}

/** 元のファイル名から、URL に使える英数字だけの短い名前を作る。 */
function asciiName(original: string): string {
	const base = original.replace(/\.[^.]+$/, '');
	return base
		.normalize('NFKD')
		.replace(/[^\w-]+/g, '-')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '')
		.toLowerCase()
		.slice(0, 40);
}

function extensionOf(name: string): string {
	return (name.split('.').pop() ?? '').toLowerCase().replace('jpeg', 'jpg');
}

export function listMedia(): Promise<MediaItem[]> {
	return readJson<MediaItem[]>(FILES.media, () => []).then((items) =>
		[...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
	);
}

export async function getMedia(id: string): Promise<MediaItem | undefined> {
	return (await listMedia()).find((m) => m.id === id);
}

type UploadResult = { ok: true; item: MediaItem } | { ok: false; error: string };

export async function saveUpload(file: File): Promise<UploadResult> {
	const originalName = file.name || 'upload';
	const ext = extensionOf(originalName);
	const isFileType = Object.hasOwn(FILE_TYPES, ext);
	const limit = isFileType ? MAX_FILE_BYTES : MAX_IMAGE_BYTES;
	if (file.size === 0) return { ok: false, error: `${originalName}: ファイルが空です。` };
	if (file.size > limit) {
		return { ok: false, error: `${originalName}: ファイルが大きすぎます（${Math.round(limit / 1024 / 1024)}MB まで）。` };
	}

	const input = Buffer.from(await file.arrayBuffer());
	const now = new Date();
	const dir = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
	const stem = `${randomId(10)}${asciiName(originalName) ? `-${asciiName(originalName)}` : ''}`;

	let kind: MediaItem['kind'];
	let storedExt: string;
	let mime: string;
	let output: Buffer = input;
	let width = 0;
	let height = 0;

	if (isFileType) {
		const type = FILE_TYPES[ext];
		if (!hasSignature(input, type.signature)) {
			return { ok: false, error: `${originalName}: ファイルの中身が拡張子（.${ext}）と一致しません。` };
		}
		kind = 'file';
		storedExt = ext;
		mime = type.mime;
	} else {
		let format: string | undefined;
		try {
			format = (await sharp(input).metadata()).format;
		} catch {
			return { ok: false, error: `${originalName}: 対応していないファイルです。${ALLOWED_LABEL}のみアップロードできます。` };
		}
		const type = format ? IMAGE_TYPES[format] : undefined;
		if (!format || !type) {
			return { ok: false, error: `${originalName}: 対応していない画像形式です（${ALLOWED_LABEL}）。` };
		}
		kind = 'image';
		storedExt = type.ext;
		mime = type.mime;

		if (format === 'gif') {
			// アニメーションを保つため、GIF は元のまま保存する
			const meta = await sharp(input).metadata();
			width = meta.width ?? 0;
			height = meta.height ?? 0;
		} else {
			// 向きを補正し、大きすぎる画像は縮小。撮影位置などのメタ情報は取り除かれる。
			let pipeline = sharp(input).rotate().resize({
				width: MAX_IMAGE_EDGE,
				height: MAX_IMAGE_EDGE,
				fit: 'inside',
				withoutEnlargement: true,
			});
			if (format === 'jpeg') pipeline = pipeline.jpeg({ quality: 85, mozjpeg: true });
			else if (format === 'png') pipeline = pipeline.png({ compressionLevel: 9 });
			else if (format === 'webp') pipeline = pipeline.webp({ quality: 85 });
			else pipeline = pipeline.avif({ quality: 60 });
			const processed = await pipeline.toBuffer({ resolveWithObject: true });
			output = processed.data;
			width = processed.info.width;
			height = processed.info.height;
		}
	}

	const relFile = `${dir}/${stem}.${storedExt}`;
	const absFile = resolveUpload(relFile);
	if (!absFile) return { ok: false, error: `${originalName}: 保存先を決められませんでした。` };
	await fs.mkdir(path.dirname(absFile), { recursive: true });
	await fs.writeFile(absFile, output);

	let thumb = '';
	if (kind === 'image') {
		const relThumb = `_thumbs/${dir}/${stem}.webp`;
		const absThumb = resolveUpload(relThumb);
		if (absThumb) {
			await fs.mkdir(path.dirname(absThumb), { recursive: true });
			await sharp(input)
				.rotate()
				.resize({ width: 480, height: 360, fit: 'cover' })
				.webp({ quality: 72 })
				.toFile(absThumb);
			thumb = UPLOAD_URL_PREFIX + relThumb;
		}
	}

	const item: MediaItem = {
		id: randomId(12),
		file: relFile,
		url: UPLOAD_URL_PREFIX + relFile,
		thumb,
		name: originalName.slice(0, 200),
		mime,
		kind,
		size: output.length,
		width,
		height,
		alt: '',
		createdAt: now.toISOString(),
	};
	await mutateJson<MediaItem[], void>(FILES.media, () => [], (items) => ({ next: [...items, item], result: undefined }));
	return { ok: true, item };
}

export function updateMedia(id: string, fields: { alt: string; name: string }): Promise<boolean> {
	return mutateJson<MediaItem[], boolean>(FILES.media, () => [], (items) => {
		const found = items.some((m) => m.id === id);
		return {
			next: items.map((m) =>
				m.id === id ? { ...m, alt: fields.alt.slice(0, 120), name: fields.name.slice(0, 200) || m.name } : m,
			),
			result: found,
		};
	});
}

export async function deleteMedia(id: string): Promise<boolean> {
	const removed = await mutateJson<MediaItem[], MediaItem | undefined>(FILES.media, () => [], (items) => ({
		next: items.filter((m) => m.id !== id),
		result: items.find((m) => m.id === id),
	}));
	if (!removed) return false;
	const targets = [removed.file, removed.thumb ? removed.thumb.slice(UPLOAD_URL_PREFIX.length) : ''];
	for (const rel of targets) {
		const abs = rel ? resolveUpload(rel) : null;
		if (abs) await fs.rm(abs, { force: true });
	}
	return true;
}

/** どの記事・資料でこのファイルが使われているか。 */
export function findUsage(media: MediaItem, posts: NewsPost[], downloads: DownloadItem[]): string[] {
	const used: string[] = [];
	for (const p of posts) {
		if (p.image === media.url || p.body.includes(media.url)) used.push(`お知らせ：${p.title}`);
	}
	for (const d of downloads) {
		if (d.image === media.url || d.href === media.url) used.push(`資料：${d.title || '(近日公開予定)'}`);
	}
	return used;
}

/** UPLOAD_DIR の外に出られないようにパスを解決する。 */
export function resolveUpload(relative: string): string | null {
	if (!relative || relative.includes('\0')) return null;
	const abs = path.resolve(UPLOAD_DIR, relative);
	return abs.startsWith(UPLOAD_DIR + path.sep) ? abs : null;
}

export const CONTENT_TYPES: Record<string, string> = {
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
	gif: 'image/gif',
	avif: 'image/avif',
	...Object.fromEntries(Object.entries(FILE_TYPES).map(([ext, t]) => [ext, t.mime])),
};
