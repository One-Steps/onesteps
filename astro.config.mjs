// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

/** 公開ドメインが決まったら、この値だけ差し替える。 */
const site = 'https://onesteps.example.jp';

// https://astro.build/config
export default defineConfig({
	site,
	trailingSlash: 'never',
	// 管理画面（/kanri）でお知らせや資料を編集できるよう、サーバー実行にする。
	output: 'server',
	adapter: node({ mode: 'standalone' }),
	vite: {
		server: {
			// 管理画面が書き込むデータ・画像で開発サーバーが再読み込みしないようにする。
			watch: { ignored: ['**/data/**'] },
		},
	},
});
