import { getCategories, labelOf } from './categories';
import { FILES } from './paths';
import { seedNews } from './seed';
import { mutateJson, readJson } from './store';
import { isPostLive, todayJst, type NewsCategory, type NewsPost, type PostStatus } from './types';
import { isAssetUrl, isLinkUrl, isValidDate, randomId, str } from './validators';

/** /news/○○ と衝突するため、記事のスラッグには使えない。 */
const RESERVED_SLUGS = ['category', 'year', 'new'];
const POST_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

const byNewest = (a: NewsPost, b: NewsPost) =>
	b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

/* ---------------------------------------------------------------- 管理画面用 */

/** 下書き・予約を含むすべての記事（新しい順）。 */
export async function listAllPosts(): Promise<NewsPost[]> {
	const posts = await readJson(FILES.news, () => seedNews);
	return [...posts].sort(byNewest);
}

export async function getPost(slug: string): Promise<NewsPost | undefined> {
	const posts = await readJson(FILES.news, () => seedNews);
	return posts.find((p) => p.slug === slug);
}

export type PostInput = Pick<
	NewsPost,
	'slug' | 'title' | 'date' | 'category' | 'status' | 'excerpt' | 'body' | 'image' | 'imageAlt' | 'externalUrl'
>;

export function parsePostForm(form: FormData): PostInput {
	const status = str(form, 'status');
	return {
		slug: str(form, 'slug').toLowerCase(),
		title: str(form, 'title'),
		date: str(form, 'date'),
		category: str(form, 'category'),
		status: (status === 'draft' ? 'draft' : 'published') satisfies PostStatus,
		excerpt: str(form, 'excerpt'),
		body: str(form, 'body'),
		image: str(form, 'image'),
		imageAlt: str(form, 'imageAlt'),
		externalUrl: str(form, 'externalUrl'),
	};
}

export type FieldErrors = Partial<Record<keyof PostInput, string>>;

export function validatePost(input: PostInput, categories: NewsCategory[]): FieldErrors {
	const errors: FieldErrors = {};
	if (!input.title) errors.title = 'タイトルを入力してください。';
	else if (input.title.length > 200) errors.title = 'タイトルは200文字以内にしてください。';
	if (input.slug) {
		if (!POST_SLUG_PATTERN.test(input.slug)) {
			errors.slug = 'URL は半角の英小文字・数字・ハイフンで入力してください（64文字まで）。';
		} else if (RESERVED_SLUGS.includes(input.slug)) {
			errors.slug = 'この URL は使えません。別の名前にしてください。';
		}
	}
	if (!isValidDate(input.date)) errors.date = '日付を正しく入力してください。';
	if (!categories.some((c) => c.slug === input.category)) errors.category = 'カテゴリを選択してください。';
	if (input.excerpt.length > 300) errors.excerpt = '抜粋は300文字以内にしてください。';
	if (input.body.length > 100_000) errors.body = '本文が長すぎます。';
	if (!isAssetUrl(input.image)) errors.image = '画像は、アップロードした画像か https:// で始まる URL を指定してください。';
	if (input.imageAlt.length > 120) errors.imageAlt = '代替テキストは120文字以内にしてください。';
	if (!isLinkUrl(input.externalUrl)) errors.externalUrl = 'リンク先は https:// で始まる URL を入力してください。';
	return errors;
}

type SaveResult = { ok: true; slug: string } | { ok: false; errors: FieldErrors };

/** 記事を保存する。originalSlug がなければ新規作成。 */
export async function savePost(input: PostInput, originalSlug: string | null): Promise<SaveResult> {
	const categories = await getCategories();
	const errors = validatePost(input, categories);
	if (Object.keys(errors).length > 0) return { ok: false, errors };

	return mutateJson<NewsPost[], SaveResult>(FILES.news, () => seedNews, (posts) => {
		const slug = input.slug || `${input.date.replaceAll('-', '')}-${randomId(4)}`;
		if (posts.some((p) => p.slug === slug && p.slug !== originalSlug)) {
			return { next: posts, result: { ok: false, errors: { slug: 'この URL は既に使われています。' } } };
		}
		const now = new Date().toISOString();
		const existing = originalSlug ? posts.find((p) => p.slug === originalSlug) : undefined;
		if (originalSlug && !existing) {
			return { next: posts, result: { ok: false, errors: { title: '編集中の記事が見つかりません（削除された可能性があります）。' } } };
		}
		const saved: NewsPost = { ...input, slug, createdAt: existing?.createdAt ?? now, updatedAt: now };
		const next = existing ? posts.map((p) => (p.slug === originalSlug ? saved : p)) : [...posts, saved];
		return { next, result: { ok: true, slug } };
	});
}

export function deletePosts(slugs: string[]): Promise<number> {
	return mutateJson<NewsPost[], number>(FILES.news, () => seedNews, (posts) => {
		const remove = new Set(slugs);
		const next = posts.filter((p) => !remove.has(p.slug));
		return { next, result: posts.length - next.length };
	});
}

export function setPostsStatus(slugs: string[], status: PostStatus): Promise<number> {
	return mutateJson<NewsPost[], number>(FILES.news, () => seedNews, (posts) => {
		const target = new Set(slugs);
		const now = new Date().toISOString();
		let count = 0;
		const next = posts.map((p) => {
			if (!target.has(p.slug) || p.status === status) return p;
			count++;
			return { ...p, status, updatedAt: now };
		});
		return { next, result: count };
	});
}

/** 記事を複製して、下書きとして保存する。新しい記事のスラッグを返す。 */
export function duplicatePost(slug: string): Promise<string | null> {
	return mutateJson<NewsPost[], string | null>(FILES.news, () => seedNews, (posts) => {
		const source = posts.find((p) => p.slug === slug);
		if (!source) return { next: posts, result: null };
		const now = new Date().toISOString();
		const copy: NewsPost = {
			...source,
			slug: `${source.slug}-copy-${randomId(3)}`.slice(0, 64),
			title: `${source.title}（コピー）`.slice(0, 200),
			status: 'draft',
			createdAt: now,
			updatedAt: now,
		};
		return { next: [...posts, copy], result: copy.slug };
	});
}

/* ---------------------------------------------------------------- 公開サイト用 */

/** 公開してよい記事だけ（下書き・予約中は除く）。新しい順。 */
export async function getPublicPosts(): Promise<NewsPost[]> {
	const today = todayJst();
	return (await listAllPosts()).filter((p) => isPostLive(p, today));
}

export async function getLatestNews(limit = 3): Promise<NewsPost[]> {
	return (await getPublicPosts()).slice(0, limit);
}

export async function getNewsByCategory(slug: string): Promise<NewsPost[]> {
	return (await getPublicPosts()).filter((p) => p.category === slug);
}

export async function getNewsByYear(year: string): Promise<NewsPost[]> {
	return (await getPublicPosts()).filter((p) => p.date.startsWith(`${year}-`));
}

/** 公開中の記事がある年を新しい順で返す（HISTORY 用）。2027年の記事が公開されれば自動で現れる。 */
export async function getNewsYears(): Promise<string[]> {
	const posts = await getPublicPosts();
	return [...new Set(posts.map((p) => p.date.slice(0, 4)))].sort((a, b) => b.localeCompare(a));
}

/** 公開中の記事を1件取得。 */
export async function getPublicPost(slug: string): Promise<NewsPost | undefined> {
	return (await getPublicPosts()).find((p) => p.slug === slug);
}

/** 一覧からのリンク先。外部 URL が設定されていればそちら、なければ記事ページ。 */
export function newsHref(post: Pick<NewsPost, 'slug' | 'externalUrl'>): string {
	return post.externalUrl || `/news/${post.slug}`;
}

export { labelOf };
