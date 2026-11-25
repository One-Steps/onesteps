import type { MediaItem } from '../lib/cms/types';
import { fetchMedia, uploadFiles } from './media-api';

type Kind = 'image' | 'file' | 'all';

const ACCEPT: Record<Kind, string> = {
	image: '.jpg,.jpeg,.png,.webp,.gif,.avif',
	file: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip',
	all: '.jpg,.jpeg,.png,.webp,.gif,.avif,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip',
};

const TITLE: Record<Kind, string> = {
	image: '画像を選ぶ',
	file: 'ファイルを選ぶ',
	all: '画像・ファイルを選ぶ',
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text !== undefined) node.textContent = text;
	return node;
}

function sizeLabel(bytes: number): string {
	if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
	return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** 画像・ファイルを選ぶ画面を開く。選ばれたら MediaItem、閉じたら null を返す。 */
export function openMediaPicker(kind: Kind): Promise<MediaItem | null> {
	return new Promise((resolve) => {
		const opener = document.activeElement as HTMLElement | null;
		let selected: MediaItem | null = null;
		let items: MediaItem[] = [];

		const modal = el('div', 'modal');
		const dialog = el('div', 'modal__dialog');
		dialog.setAttribute('role', 'dialog');
		dialog.setAttribute('aria-modal', 'true');
		dialog.setAttribute('aria-label', TITLE[kind]);

		const head = el('div', 'modal__head');
		head.append(el('h2', 'modal__title', TITLE[kind]));
		const closeButton = el('button', 'btn btn--sm', '閉じる');
		closeButton.type = 'button';
		head.append(closeButton);

		const bar = el('div', 'modal__bar');
		const search = el('input');
		search.type = 'search';
		search.placeholder = 'ファイル名で検索';
		search.setAttribute('aria-label', 'ファイル名で検索');
		const fileInput = el('input');
		fileInput.type = 'file';
		fileInput.multiple = true;
		fileInput.accept = ACCEPT[kind];
		fileInput.hidden = true;
		const uploadButton = el('button', 'btn btn--primary btn--sm', 'アップロード');
		uploadButton.type = 'button';
		bar.append(search, uploadButton, fileInput);

		const body = el('div', 'modal__body');
		const status = el('div', 'upload-status');
		status.style.padding = '0 20px';
		const grid = el('div', 'media-grid');
		body.append(status, grid);

		const foot = el('div', 'modal__foot');
		const selectedLabel = el('span', 'modal__selected', '未選択');
		const choose = el('button', 'btn btn--primary', 'この内容を使う');
		choose.type = 'button';
		choose.disabled = true;
		foot.append(selectedLabel, choose);

		dialog.append(head, bar, body, foot);
		modal.append(dialog);
		document.body.append(modal);
		document.body.style.overflow = 'hidden';

		const finish = (result: MediaItem | null) => {
			document.removeEventListener('keydown', onKey);
			modal.remove();
			document.body.style.overflow = '';
			opener?.focus();
			resolve(result);
		};

		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape') finish(null);
		};
		document.addEventListener('keydown', onKey);

		const select = (item: MediaItem | null) => {
			selected = item;
			choose.disabled = !item;
			selectedLabel.textContent = item ? item.name : '未選択';
			grid.querySelectorAll<HTMLElement>('.media-card').forEach((card) => {
				card.classList.toggle('is-selected', card.dataset.id === item?.id);
			});
		};

		const render = () => {
			grid.replaceChildren();
			if (items.length === 0) {
				const empty = el('p', 'empty', 'まだ何もアップロードされていません。「アップロード」から追加してください。');
				empty.style.gridColumn = '1 / -1';
				grid.append(empty);
				return;
			}
			for (const item of items) {
				const card = el('button', 'media-card');
				card.type = 'button';
				card.dataset.id = item.id;
				const thumb = el('span', 'media-card__thumb');
				if (item.kind === 'image') {
					const image = el('img');
					image.src = item.thumb || item.url;
					image.alt = '';
					image.loading = 'lazy';
					thumb.append(image);
				} else {
					thumb.textContent = item.name.split('.').pop()?.toUpperCase() ?? 'FILE';
				}
				card.append(thumb, el('span', 'media-card__name', item.name), el('span', 'media-card__meta', sizeLabel(item.size)));
				card.addEventListener('click', () => select(item));
				card.addEventListener('dblclick', () => finish(item));
				grid.append(card);
			}
			select(selected && items.find((i) => i.id === selected?.id) ? selected : null);
		};

		const load = async () => {
			try {
				items = await fetchMedia(kind, search.value.trim());
				render();
			} catch {
				status.replaceChildren(el('p', 'is-error', '一覧を読み込めませんでした。ページを再読み込みしてください。'));
			}
		};

		let timer: number | undefined;
		search.addEventListener('input', () => {
			window.clearTimeout(timer);
			timer = window.setTimeout(load, 250);
		});

		uploadButton.addEventListener('click', () => fileInput.click());
		fileInput.addEventListener('change', async () => {
			const files = [...(fileInput.files ?? [])];
			fileInput.value = '';
			if (files.length === 0) return;
			uploadButton.disabled = true;
			const outcome = await uploadFiles(files, (done, total, current) => {
				status.replaceChildren(el('p', '', current ? `アップロード中… (${done + 1}/${total}) ${current}` : ''));
			});
			uploadButton.disabled = false;
			status.replaceChildren(...outcome.errors.map((message) => el('p', 'is-error', message)));
			await load();
			if (outcome.items[0]) select(items.find((i) => i.id === outcome.items[0].id) ?? null);
		});

		closeButton.addEventListener('click', () => finish(null));
		modal.addEventListener('mousedown', (event) => {
			if (event.target === modal) finish(null);
		});
		choose.addEventListener('click', () => finish(selected));

		load();
		search.focus();
	});
}
