// ローカルの data/（お知らせ・資料・実績・画像など）を、Vercel Blob へ移す。
//
// 使い方:
//   BLOB_READ_WRITE_TOKEN=... npm run data:migrate            # 実行
//   BLOB_READ_WRITE_TOKEN=... npm run data:migrate -- --dry-run   # 何を送るかだけ表示
//   オプション: --dir=./data（元のフォルダ） --force（すでにある同名ファイルも上書き） --with-inquiries（お問い合わせ履歴も移す）
//
// 移さないもの: auth.json（本番のパスワードは本番側で設定）、secret.key（ログイン署名用の鍵）。
// 本番に同じ名前がすでにあれば、--force を付けない限り上書きしない（本番で編集した内容を守るため）。
import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';
import { BlobPreconditionFailedError, put } from '@vercel/blob';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

const dryRun = flag('dry-run');
const force = flag('force');
const withInquiries = flag('with-inquiries');
const dir = resolve(option('dir') ?? './data');

const hasCredentials = process.env.BLOB_READ_WRITE_TOKEN || (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN);
if (!dryRun && !hasCredentials) {
	console.error(
		'Blob の認証情報がありません。BLOB_READ_WRITE_TOKEN を指定するか、`vercel link` と `vercel env pull` で BLOB_STORE_ID と VERCEL_OIDC_TOKEN を用意してください。',
	);
	process.exit(1);
}

const CONTENT_TYPES = {
	'.json': 'application/json; charset=utf-8',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.png': 'image/png',
	'.webp': 'image/webp',
	'.gif': 'image/gif',
	'.avif': 'image/avif',
	'.pdf': 'application/pdf',
	'.doc': 'application/msword',
	'.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	'.xls': 'application/vnd.ms-excel',
	'.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	'.ppt': 'application/vnd.ms-powerpoint',
	'.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
	'.zip': 'application/zip',
};

const SKIP = new Set(['auth.json', 'secret.key']);
if (!withInquiries) SKIP.add('inquiries.json');

async function walk(folder) {
	const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
	const files = [];
	for (const entry of entries) {
		const full = join(folder, entry.name);
		if (entry.isDirectory()) files.push(...(await walk(full)));
		else if (entry.isFile()) files.push(full);
	}
	return files;
}

/** [ローカルのパス, Blob の名前] の一覧。data/*.json は data/ へ、data/uploads/** は uploads/ へ。 */
const jobs = [];
for (const file of await walk(dir)) {
	const rel = relative(dir, file).split('\\').join('/');
	if (rel.endsWith('.tmp')) continue;
	if (rel.startsWith('uploads/')) {
		jobs.push([file, rel]);
	} else if (!rel.includes('/') && rel.endsWith('.json') && !SKIP.has(rel)) {
		jobs.push([file, `data/${rel}`]);
	}
}

if (jobs.length === 0) {
	console.log(`${dir} に移すファイルがありません。`);
	process.exit(0);
}

let sent = 0;
let skipped = 0;
let failed = 0;
for (const [file, pathname] of jobs) {
	const contentType = CONTENT_TYPES[extname(file).toLowerCase()];
	if (!contentType) {
		console.log(`- 対象外の形式のためスキップ: ${pathname}`);
		skipped++;
		continue;
	}
	if (dryRun) {
		console.log(`  送信予定: ${pathname}`);
		sent++;
		continue;
	}
	try {
		await put(pathname, await readFile(file), {
			access: 'private',
			contentType,
			addRandomSuffix: false,
			allowOverwrite: force,
			// 認証は読み書きトークンを優先する（なければ環境変数・OIDC から自動で選ばれる）
			...(process.env.BLOB_READ_WRITE_TOKEN ? { token: process.env.BLOB_READ_WRITE_TOKEN } : {}),
		});
		console.log(`  送信: ${pathname}`);
		sent++;
	} catch (error) {
		const exists = error instanceof BlobPreconditionFailedError || /already exist/i.test(String(error?.message));
		if (exists) {
			console.log(`- すでにあるためスキップ: ${pathname}（上書きするには --force）`);
			skipped++;
		} else {
			console.error(`! 失敗: ${pathname} — ${error?.message ?? error}`);
			failed++;
		}
	}
}

console.log(`\n${dryRun ? '（確認のみ）' : ''}送信 ${sent} 件 / スキップ ${skipped} 件 / 失敗 ${failed} 件`);
if (failed > 0) process.exit(1);
