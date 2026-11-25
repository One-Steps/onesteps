import { FILES } from './paths';
import { seedCategories } from './seed';
import { mutateJson, readJson } from './store';
import type { NewsCategory, NewsPost } from './types';

export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;

export function getCategories(): Promise<NewsCategory[]> {
	return readJson(FILES.categories, () => seedCategories);
}

export function labelOf(categories: NewsCategory[], slug: string): string {
	return categories.find((c) => c.slug === slug)?.label ?? slug;
}

type Result = { ok: true } | { ok: false; error: string };

export function addCategory(slug: string, label: string): Promise<Result> {
	slug = slug.trim().toLowerCase();
	label = label.trim();
	if (!SLUG_PATTERN.test(slug)) {
		return Promise.resolve({ ok: false, error: 'スラッグは半角の英小文字・数字・ハイフンで入力してください（40文字まで）。' });
	}
	if (!label || label.length > 30) {
		return Promise.resolve({ ok: false, error: 'カテゴリ名は1〜30文字で入力してください。' });
	}
	return mutateJson<NewsCategory[], Result>(FILES.categories, () => seedCategories, (list) => {
		if (list.some((c) => c.slug === slug)) {
			return { next: list, result: { ok: false, error: 'そのスラッグは既に使われています。' } };
		}
		if (list.some((c) => c.label === label)) {
			return { next: list, result: { ok: false, error: '同じ名前のカテゴリが既にあります。' } };
		}
		return { next: [...list, { slug, label }], result: { ok: true } };
	});
}

export function renameCategory(slug: string, label: string): Promise<Result> {
	label = label.trim();
	if (!label || label.length > 30) {
		return Promise.resolve({ ok: false, error: 'カテゴリ名は1〜30文字で入力してください。' });
	}
	return mutateJson<NewsCategory[], Result>(FILES.categories, () => seedCategories, (list) => {
		if (!list.some((c) => c.slug === slug)) {
			return { next: list, result: { ok: false, error: 'カテゴリが見つかりません。' } };
		}
		if (list.some((c) => c.slug !== slug && c.label === label)) {
			return { next: list, result: { ok: false, error: '同じ名前のカテゴリが既にあります。' } };
		}
		return { next: list.map((c) => (c.slug === slug ? { ...c, label } : c)), result: { ok: true } };
	});
}

export function moveCategory(slug: string, direction: 'up' | 'down'): Promise<void> {
	return mutateJson<NewsCategory[], void>(FILES.categories, () => seedCategories, (list) => {
		const i = list.findIndex((c) => c.slug === slug);
		const j = direction === 'up' ? i - 1 : i + 1;
		if (i < 0 || j < 0 || j >= list.length) return { next: list, result: undefined };
		const next = [...list];
		[next[i], next[j]] = [next[j], next[i]];
		return { next, result: undefined };
	});
}

/** 記事で使われているカテゴリは削除できない。 */
export async function deleteCategory(slug: string, posts: NewsPost[]): Promise<Result> {
	const used = posts.filter((p) => p.category === slug).length;
	if (used > 0) {
		return { ok: false, error: `このカテゴリは ${used} 件の記事で使われています。先に記事のカテゴリを変更してください。` };
	}
	return mutateJson<NewsCategory[], Result>(FILES.categories, () => seedCategories, (list) => ({
		next: list.filter((c) => c.slug !== slug),
		result: { ok: true },
	}));
}
