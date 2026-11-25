/** お知らせ本文の Markdown エディタ（ツールバー・プレビュー・画像挿入）。 */

document.querySelectorAll<HTMLElement>('[data-md]').forEach((root) => {
	const textarea = root.querySelector<HTMLTextAreaElement>('textarea')!;
	const preview = root.querySelector<HTMLElement>('[data-md-preview]')!;
	const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-md-tab]')];

	const notify = () => {
		textarea.dispatchEvent(new Event('input', { bubbles: true }));
	};

	/** 選択範囲を前後の記号で囲む。何も選んでいなければ見本の文字を入れて選択状態にする。 */
	const wrap = (before: string, after: string, sample: string) => {
		const { selectionStart: start, selectionEnd: end, value } = textarea;
		const selected = value.slice(start, end) || sample;
		textarea.setRangeText(`${before}${selected}${after}`, start, end, 'end');
		textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
		textarea.focus();
		notify();
	};

	/** 選択している行（または現在の行）の先頭に記号を付ける。 */
	const prefixLines = (prefix: (index: number) => string) => {
		const { selectionStart: start, selectionEnd: end, value } = textarea;
		const lineStart = value.lastIndexOf('\n', start - 1) + 1;
		const nextBreak = value.indexOf('\n', end);
		const lineEnd = nextBreak === -1 ? value.length : nextBreak;
		const lines = value.slice(lineStart, lineEnd).split('\n');
		const replaced = lines.map((line, i) => `${prefix(i)}${line}`).join('\n');
		textarea.setRangeText(replaced, lineStart, lineEnd, 'select');
		textarea.focus();
		notify();
	};

	const insertBlock = (text: string) => {
		const { selectionStart: start, selectionEnd: end, value } = textarea;
		const lead = start > 0 && !value.slice(0, start).endsWith('\n\n') ? (value.slice(0, start).endsWith('\n') ? '\n' : '\n\n') : '';
		textarea.setRangeText(`${lead}${text}\n\n`, start, end, 'end');
		textarea.focus();
		notify();
	};

	const actions: Record<string, () => void | Promise<void>> = {
		h2: () => prefixLines(() => '## '),
		h3: () => prefixLines(() => '### '),
		bold: () => wrap('**', '**', '太字にする文字'),
		italic: () => wrap('*', '*', '斜体にする文字'),
		link: () => {
			const url = window.prompt('リンク先の URL（https://… または /about など）', 'https://');
			if (!url || url === 'https://') return;
			wrap('[', `](${url.trim()})`, 'リンクの文字');
		},
		ul: () => prefixLines(() => '- '),
		ol: () => prefixLines((i) => `${i + 1}. `),
		quote: () => prefixLines(() => '> '),
		hr: () => insertBlock('---'),
		image: async () => {
			const { openMediaPicker } = await import('./media-picker');
			const item = await openMediaPicker('image');
			if (!item) return;
			const alt = (item.alt || item.name.replace(/\.[^.]+$/, '')).replace(/[\[\]]/g, '');
			insertBlock(`![${alt}](${item.url})`);
		},
		file: async () => {
			const { openMediaPicker } = await import('./media-picker');
			const item = await openMediaPicker('file');
			if (!item) return;
			wrap('[', `](${item.url})`, item.name);
		},
	};

	root.querySelectorAll<HTMLButtonElement>('[data-md-action]').forEach((button) => {
		button.addEventListener('click', () => {
			showTab('edit');
			void actions[button.dataset.mdAction ?? '']?.();
		});
	});

	/* ---- プレビュー（公開ページと同じ変換をサーバーで行う） */
	let previewTimer = 0;
	const renderPreview = async () => {
		const markdown = textarea.value;
		if (!markdown.trim()) {
			preview.innerHTML = '<p class="md__placeholder">本文がまだ入力されていません。</p>';
			return;
		}
		preview.style.opacity = '0.5';
		try {
			const response = await fetch('/api/kanri/preview', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ markdown }),
			});
			if (!response.ok) throw new Error(String(response.status));
			const data = (await response.json()) as { html: string };
			preview.innerHTML = data.html;
		} catch {
			preview.innerHTML = '<p class="md__placeholder">プレビューを表示できませんでした。ログインの有効期限が切れた可能性があります。</p>';
		}
		preview.style.opacity = '';
	};

	function showTab(name: string) {
		const isPreview = name === 'preview';
		tabs.forEach((tab) => tab.setAttribute('aria-selected', String(tab.dataset.mdTab === name)));
		textarea.hidden = isPreview;
		preview.hidden = !isPreview;
		root.querySelectorAll<HTMLButtonElement>('[data-md-action]').forEach((b) => (b.disabled = isPreview));
		if (isPreview) {
			window.clearTimeout(previewTimer);
			void renderPreview();
		} else {
			textarea.focus();
		}
	}

	tabs.forEach((tab) => tab.addEventListener('click', () => showTab(tab.dataset.mdTab ?? 'edit')));

	/* ---- 画像をドラッグ＆ドロップ／貼り付けでアップロード */
	const uploadAndInsert = async (files: File[]) => {
		const images = files.filter((file) => file.type.startsWith('image/'));
		if (images.length === 0) return;
		const { uploadFiles } = await import('./media-api');
		const outcome = await uploadFiles(images);
		for (const item of outcome.items) {
			insertBlock(`![${item.name.replace(/\.[^.]+$/, '').replace(/[\[\]]/g, '')}](${item.url})`);
		}
		if (outcome.errors.length) window.alert(outcome.errors.join('\n'));
	};

	textarea.addEventListener('paste', (event) => {
		const files = [...(event.clipboardData?.files ?? [])];
		if (files.some((file) => file.type.startsWith('image/'))) {
			event.preventDefault();
			void uploadAndInsert(files);
		}
	});
	textarea.addEventListener('dragover', (event) => {
		if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
	});
	textarea.addEventListener('drop', (event) => {
		const files = [...(event.dataTransfer?.files ?? [])];
		if (files.length) {
			event.preventDefault();
			void uploadAndInsert(files);
		}
	});
});
