/** 管理画面すべてのページで使う、小さな動き。 */

/* ---------------------------------------------------------------- スマホのメニュー */
const body = document.body;
const toggle = document.getElementById('menu-toggle');
toggle?.addEventListener('click', () => {
	const open = body.classList.toggle('is-menu-open');
	toggle.setAttribute('aria-expanded', String(open));
});

/* ---------------------------------------------------------------- 削除前の確認 */
document.addEventListener('click', (event) => {
	const target = (event.target as Element).closest<HTMLElement>('[data-confirm]');
	if (target && !window.confirm(target.dataset.confirm)) {
		event.preventDefault();
		event.stopPropagation();
	}
});

/* ---------------------------------------------------------------- 一覧のまとめて操作 */
document.querySelectorAll<HTMLFormElement>('form[data-bulk-form]').forEach((form) => {
	const boxes = () => [...form.querySelectorAll<HTMLInputElement>('input[data-row-check]')];
	const all = form.querySelector<HTMLInputElement>('input[data-select-all]');
	const bar = form.querySelector<HTMLElement>('[data-bulk-bar]');
	const count = form.querySelector<HTMLElement>('[data-bulk-count]');

	const update = () => {
		const checked = boxes().filter((box) => box.checked).length;
		bar?.classList.toggle('is-visible', checked > 0);
		if (count) count.textContent = `${checked}件を選択中`;
		if (all) {
			all.checked = checked > 0 && checked === boxes().length;
			all.indeterminate = checked > 0 && checked < boxes().length;
		}
	};

	all?.addEventListener('change', () => {
		boxes().forEach((box) => (box.checked = all.checked));
		update();
	});
	form.addEventListener('change', (event) => {
		if ((event.target as Element).matches('input[data-row-check]')) update();
	});
});

/* ---------------------------------------------------------------- URL のコピー */
document.querySelectorAll<HTMLButtonElement>('button[data-copy]').forEach((button) => {
	button.addEventListener('click', async () => {
		const original = button.textContent;
		try {
			await navigator.clipboard.writeText(button.dataset.copy ?? '');
			button.textContent = 'コピーしました';
		} catch {
			window.prompt('コピーしてください', button.dataset.copy ?? '');
		}
		window.setTimeout(() => (button.textContent = original), 1500);
	});
});

/* ---------------------------------------------------------------- 文字数カウンター */
document.querySelectorAll<HTMLElement>('[data-counter]').forEach((counter) => {
	const input = document.getElementById(counter.dataset.counter ?? '') as HTMLInputElement | HTMLTextAreaElement | null;
	if (!input) return;
	const max = Number(counter.dataset.max) || 0;
	const update = () => {
		counter.textContent = `${input.value.length}${max ? ` / ${max}` : ''}`;
		counter.style.color = max && input.value.length > max ? 'var(--danger)' : '';
	};
	input.addEventListener('input', update);
	update();
});

/* ---------------------------------------------------------------- 編集中の離脱防止・Ctrl+S */
document.querySelectorAll<HTMLFormElement>('form[data-guard]').forEach((form) => {
	let dirty = false;
	let submitting = false;
	form.addEventListener('input', () => (dirty = true));
	form.addEventListener('change', () => (dirty = true));
	form.addEventListener('submit', () => (submitting = true));
	window.addEventListener('beforeunload', (event) => {
		if (dirty && !submitting) {
			event.preventDefault();
			event.returnValue = '';
		}
	});
	document.addEventListener('keydown', (event) => {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
			event.preventDefault();
			const submit = form.querySelector<HTMLElement>('[data-save]');
			if (submit instanceof HTMLButtonElement) form.requestSubmit(submit);
			else form.requestSubmit();
		}
	});
	// 値を自動で入れたとき（画像選択など）も「編集した」とみなす
	form.addEventListener('cms:change', () => (dirty = true));
});

/* ---------------------------------------------------------------- 画像・ファイルの選択欄 */
const fields = document.querySelectorAll<HTMLElement>('[data-media-field]');
if (fields.length > 0) {
	fields.forEach((field) => {
		const kind = (field.dataset.kind as 'image' | 'file' | 'all') ?? 'image';
		const input = field.querySelector<HTMLInputElement>('[data-input]')!;
		const preview = field.querySelector<HTMLElement>('[data-preview]');
		const pick = field.querySelector<HTMLButtonElement>('[data-pick]');
		const clear = field.querySelector<HTMLButtonElement>('[data-clear]');
		const altTarget = field.dataset.altTarget ? (document.querySelector(field.dataset.altTarget) as HTMLInputElement | null) : null;

		const refresh = () => {
			if (!preview) return;
			const value = input.value.trim();
			if (value && /^(\/uploads\/|https:\/\/)/.test(value) && kind !== 'file') {
				const image = document.createElement('img');
				image.alt = '';
				image.src = value;
				image.addEventListener('error', () => {
					preview.replaceChildren(Object.assign(document.createElement('span'), { textContent: '画像を表示できません' }));
				});
				preview.replaceChildren(image);
			} else {
				preview.replaceChildren(Object.assign(document.createElement('span'), { textContent: '画像は未設定です' }));
			}
		};

		const changed = () => input.form?.dispatchEvent(new Event('cms:change'));

		pick?.addEventListener('click', async () => {
			const { openMediaPicker } = await import('./media-picker');
			const item = await openMediaPicker(kind);
			if (!item) return;
			input.value = item.url;
			if (altTarget && !altTarget.value && item.alt) altTarget.value = item.alt;
			refresh();
			changed();
		});
		clear?.addEventListener('click', () => {
			input.value = '';
			refresh();
			changed();
		});
		input.addEventListener('change', refresh);
	});
}
