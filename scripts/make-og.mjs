// SNS・Slack などのリンクカードに出す画像 (OGP, 1200x630) を作る。
// 使い方: npm run og:make   (出力: public/images/og/*.jpg)
//
// 文字の描画に日本語フォントが必要。macOS のヒラギノ角ゴを使う (他の OS では FONT 環境変数で変えられる)。
// 画像は作って git に入れてあるので、文言や写真を変えたいときだけ実行する。
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pub = (p) => resolve(root, 'public', p);
const out = pub('images/og');
await mkdir(out, { recursive: true });

const W = 1200;
const H = 630;
const BRAND = '#3433c2';
const FONT = process.env.FONT || 'Hiragino Sans';

/** @typedef {{ file: string, title: string[], sub: string[], photo?: string, titleSize?: number }} Card */

/** @type {Card[]} */
const cards = [
	{
		file: 'manufacturing',
		title: ['製造業特化', 'AIソリューション'],
		sub: ['図面、工程、発注。', '製造業のAI変革を、現場から動かす。'],
		photo: 'images/manufacturing-ai-poster.jpg',
	},
	{
		file: 'ai-development',
		title: ['オーダーメイド', 'AI開発'],
		sub: ['AIをつくる前に、', '任せる範囲を決める。'],
		photo: 'images/custom-ai-development-poster.jpg',
	},
	{
		file: 'ai-consulting',
		title: ['AI', 'コンサルティング'],
		sub: ['戦略から組織づくり、実行まで。', '発注者側の立場で伴走します。'],
		photo: 'images/business/ai-consulting.jpg',
	},
	{
		file: 'ai-training',
		title: ['AI研修'],
		sub: ['「AIを学ぶ」から、', '「自社の業務のAIをつくる」へ。'],
		photo: 'images/training/workshop.webp',
	},
	{ file: 'about', title: ['私たちについて'], sub: ['世の中を一歩前進させる', '企業になる'] },
	{ file: 'news', title: ['お知らせ'], sub: ['最新のニュース・', 'メディア掲載・登壇情報'] },
	{ file: 'demos', title: ['デモギャラリー'], sub: ['業務に合わせてつくった', 'AIの画面をご覧いただけます'] },
	{ file: 'exhibitions', title: ['出展情報'], sub: ['展示会の出展予定と、', 'これまでの出展情報'] },
	{ file: 'contact', title: ['お問い合わせ'], sub: ['AI活用・開発のご相談を、', 'お気軽にご連絡ください'] },
];

const escapeXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ロゴ (icon-512.png の中の「One StepS」部分だけを切り出す)
const logo = await sharp(pub('icon-512.png'))
	.extract({ left: 46, top: 197, width: 421, height: 110 })
	.resize({ height: 56 })
	.toBuffer();

const PANEL = 660; // 左の文字の領域の幅

function textSvg(card) {
	const size = card.titleSize ?? (card.title.some((l) => l.length > 7) ? 56 : 64);
	const titleY = 250;
	const lines = card.title
		.map((line, i) => `<text x="72" y="${titleY + i * (size + 14)}" font-size="${size}" font-weight="700" fill="#16181d">${escapeXml(line)}</text>`)
		.join('');
	const subY = titleY + (card.title.length - 1) * (size + 14) + 78;
	const subs = card.sub
		.map((line, i) => `<text x="72" y="${subY + i * 42}" font-size="28" font-weight="400" fill="#5b616b">${escapeXml(line)}</text>`)
		.join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${PANEL}" height="${H}" font-family="${FONT}, 'Hiragino Kaku Gothic ProN', sans-serif">
		<rect x="72" y="150" width="64" height="8" rx="4" fill="${BRAND}"/>
		${lines}${subs}
	</svg>`;
}

const base = (extra = []) =>
	sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } }).composite(extra);

for (const card of cards) {
	const layers = [
		{ input: Buffer.from(textSvg(card)), left: 0, top: 0 },
		{ input: logo, left: 72, top: H - 56 - 52 },
	];
	if (card.photo) {
		const photo = await sharp(pub(card.photo))
			.resize(W - PANEL + 60, H, { fit: 'cover', position: 'centre' })
			.toBuffer();
		layers.push({ input: photo, left: PANEL - 60, top: 0 });
		// 写真の左端を白くぼかして、文字の領域となじませる
		const fade = Buffer.from(
			`<svg xmlns="http://www.w3.org/2000/svg" width="140" height="${H}"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="140" height="${H}" fill="url(#g)"/></svg>`,
		);
		layers.push({ input: fade, left: PANEL - 60, top: 0 });
	} else {
		// 写真のないページ: 右側はブランドカラーの面にする
		const panel = Buffer.from(
			`<svg xmlns="http://www.w3.org/2000/svg" width="${W - PANEL}" height="${H}"><rect width="${W - PANEL}" height="${H}" fill="${BRAND}"/><rect x="${(W - PANEL) / 2 - 90}" y="${H / 2 - 90}" width="180" height="180" rx="36" fill="#fff" fill-opacity="0.14"/><text x="${(W - PANEL) / 2}" y="${H / 2 + 22}" font-family="${FONT}, sans-serif" font-size="68" font-weight="700" fill="#fff" text-anchor="middle">One</text></svg>`,
		);
		layers.push({ input: panel, left: PANEL, top: 0 });
	}
	await base(layers).jpeg({ quality: 86, mozjpeg: true }).toFile(resolve(out, `${card.file}.jpg`));
	console.log(`作成: public/images/og/${card.file}.jpg`);
}

// 既定の画像 (トップ・お知らせの個別ページなど画像のないページ用): 用意された画像を 1200x630 にそろえる
await sharp(resolve(root, 'scripts/og-default-source.jpg'))
	.resize(W, H, { fit: 'cover', kernel: 'lanczos3' })
	.jpeg({ quality: 90, mozjpeg: true })
	.toFile(resolve(out, 'default.jpg'));
console.log('作成: public/images/og/default.jpg');
