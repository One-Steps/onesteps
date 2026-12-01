// デモ側で撮影したガイドツアー (tour/out/<slug>/) をサイトに取り込む。
// 使い方: npm run tour:import -- ../demo-floor-heating-planner/tour/out/drawing-layout-estimate
// tour.json は src/tours/<slug>.json に、画像とつなぎの動画は public/tours/<slug>/ に写す。厳密な検証はビルド時 (src/config/demos.ts の getTour) に行う
// 動画は音声トラックが無いことを ffprobe で確かめる (ffprobe が無いと取り込めない)
import { execFile } from 'node:child_process';
import { copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { hasAudio, importProblems } from './import-tour-check.mjs';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const from = process.argv[2];
if (!from) {
	console.error('使い方: npm run tour:import -- <デモ側の tour/out/<slug> のパス>');
	process.exit(1);
}

const fail = (message) => {
	console.error(`取り込めません: ${message}`);
	process.exit(1);
};

const tour = JSON.parse(await readFile(resolve(from, 'tour.json'), 'utf8'));
const steps = Array.isArray(tour.steps) ? tour.steps : [];
const files = steps.flatMap((s) => [s.image, s.clip]).filter((f) => typeof f === 'string');
const sizes = Object.fromEntries(await Promise.all(files.map(async (f) => [f, await stat(resolve(from, f)).then((s) => s.size, () => undefined)])));
const problems = importProblems(tour, sizes);
if (problems.length > 0) fail(`\n- ${problems.join('\n- ')}`);

for (const clip of steps.map((s) => s.clip).filter(Boolean)) {
	const probe = await promisify(execFile)('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', resolve(from, clip)]).catch((e) => {
		if (e.code === 'ENOENT') fail('ffprobe が無いので、動画に音声が無いことを確かめられません (ffmpeg を入れてください)');
		fail(`動画を読めません: ${clip}`);
	});
	if (hasAudio(probe.stdout)) fail(`動画に音声トラックがあります: ${clip}`);
}

const imageDir = resolve(root, 'public/tours', tour.slug);
await rm(imageDir, { recursive: true, force: true });
await mkdir(imageDir, { recursive: true });
for (const f of files) await copyFile(resolve(from, f), resolve(imageDir, f));
await mkdir(resolve(root, 'src/tours'), { recursive: true });
await writeFile(resolve(root, 'src/tours', `${tour.slug}.json`), `${JSON.stringify(tour, null, '\t')}\n`);
const clips = steps.filter((s) => s.clip).length;
console.log(`取り込みました: ${tour.slug} (${steps.length} ステップ${clips ? `、動画 ${clips} 本` : ''})`);
