// デモ側で撮影したガイドツアー (tour/out/<slug>/) をサイトに取り込む。
// 使い方: npm run tour:import -- ../demo-floor-heating-planner/tour/out/floor-heating-planner
// tour.json は src/tours/<slug>.json に、画像は public/tours/<slug>/ に写す。厳密な検証はビルド時 (src/config/demos.ts の getTour) に行う
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const from = process.argv[2];
if (!from) {
	console.error('使い方: npm run tour:import -- <デモ側の tour/out/<slug> のパス>');
	process.exit(1);
}

// サイト内のパスだけ (src/lib/tour/validate.ts の isInternalHref と同じ規則)
const INTERNAL_HREF = /^\/(?![\/\\])[^\s\\\x00-\x1f]*$/;

const fail = (message) => {
	console.error(`取り込めません: ${message}`);
	process.exit(1);
};

const tour = JSON.parse(await readFile(resolve(from, 'tour.json'), 'utf8'));
if (tour.version !== 1) fail(`対応していない形式の版です: ${tour.version}`);
if (typeof tour.slug !== 'string' || !/^[a-z0-9-]+$/.test(tour.slug)) fail(`slug が正しくありません: ${tour.slug}`);
for (const c of tour.outro?.ctas ?? []) {
	if (typeof c.href !== 'string' || !INTERNAL_HREF.test(c.href)) fail(`最後のボタンの行き先がサイト内ではありません: ${c.href}`);
}
for (const s of tour.steps ?? []) {
	if (!/^\d{2}\.webp$/.test(s.image ?? '')) fail(`画像の名前が正しくありません: ${s.image}`);
	if (!existsSync(resolve(from, s.image))) fail(`画像がありません: ${s.image}`);
}

const imageDir = resolve(root, 'public/tours', tour.slug);
await rm(imageDir, { recursive: true, force: true });
await mkdir(imageDir, { recursive: true });
for (const s of tour.steps) await copyFile(resolve(from, s.image), resolve(imageDir, s.image));
await mkdir(resolve(root, 'src/tours'), { recursive: true });
await writeFile(resolve(root, 'src/tours', `${tour.slug}.json`), `${JSON.stringify(tour, null, '\t')}\n`);
console.log(`取り込みました: ${tour.slug} (${tour.steps.length} ステップ)`);
