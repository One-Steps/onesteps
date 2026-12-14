// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';

/** 公開ドメイン（canonical や OGP の URL に使われる）。 */
const site = 'https://onesteps.co.jp';

/** Vercel でビルドするときは Vercel 用、それ以外（開発・自前サーバー）は Node 用にする。 */
const onVercel = Boolean(process.env.VERCEL);

// https://astro.build/config
export default defineConfig({
	site,
	trailingSlash: 'never',
	// 管理画面（/kanri）でお知らせや資料を編集できるよう、サーバー実行にする。
	output: 'server',
	adapter: onVercel ? vercel({ maxDuration: 60 }) : node({ mode: 'standalone' }),
	vite: {
		server: {
			// 管理画面が書き込むデータ・画像で開発サーバーが再読み込みしないようにする。
			watch: { ignored: ['**/data/**'] },
		},
	},
});
