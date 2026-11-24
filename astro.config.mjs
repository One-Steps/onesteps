// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

/** 公開ドメインが決まったら、この値だけ差し替える。 */
const site = 'https://onesteps.example.jp';

// https://astro.build/config
export default defineConfig({
	site,
	trailingSlash: 'never',
	integrations: [sitemap()],
});
