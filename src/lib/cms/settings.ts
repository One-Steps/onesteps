import { FILES } from './paths';
import { seedSettings } from './seed';
import { mutateJson, readJson } from './store';
import type { SiteSettings } from './types';
import { str } from './validators';

export async function getSettings(): Promise<SiteSettings> {
	// 項目が増えても、保存済みのファイルに無い項目は初期値で補う
	const saved = await readJson<Partial<SiteSettings>>(FILES.settings, () => ({}));
	return { ...seedSettings, ...saved };
}

export function parseSettingsForm(form: FormData): SiteSettings {
	return {
		newsLead: str(form, 'newsLead'),
		downloadLead: str(form, 'downloadLead'),
	};
}

export function validateSettings(input: SiteSettings): Partial<Record<keyof SiteSettings, string>> {
	const errors: Partial<Record<keyof SiteSettings, string>> = {};
	if (input.newsLead.length > 120) errors.newsLead = '120文字以内にしてください。';
	if (input.downloadLead.length > 200) errors.downloadLead = '200文字以内にしてください。';
	return errors;
}

export function saveSettings(input: SiteSettings): Promise<void> {
	return mutateJson<SiteSettings, void>(FILES.settings, () => seedSettings, () => ({ next: input, result: undefined }));
}
