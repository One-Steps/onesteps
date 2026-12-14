import { describe, expect, it } from 'vitest';
import { getLpPage, lpPages, resolveLpOrigin } from './lp-pages';
import { documentByType, inquiryGroups } from './contact';
import { isOriginTarget } from '../lib/origin-links';

describe('サービスLPからのお問い合わせ', () => {
	it.each([
		['/ai-development', 'ai-development', 'development'],
		['/ai-for-consulting', 'ai-consulting', 'consulting'],
		['/ai-for-training', 'ai-training', 'training'],
	])('%s の相談と資料申し込みを対応するサービスで受け付ける', (path, type, variant) => {
		const lp = getLpPage(path);
		expect(lp.contact).toBe(`/contact?type=${type}`);
		expect(inquiryGroups.flatMap((group) => group.options)).toContainEqual({ value: type, label: lp.label });
		expect(lp.download).toBe(`${path}/download`);
		expect(isOriginTarget(lp.download)).toBe(true);
		expect(lp.variant).toBe(variant);
		expect(documentByType[`document-${variant}`].title).toContain(lp.label);
	});
});

describe('resolveLpOrigin', () => {
	it('4 つの LP だけを戻り先にできる', () => {
		expect(lpPages.map((p) => p.path).sort()).toEqual(['/ai-development', '/ai-for-consulting', '/ai-for-manufacturing', '/ai-for-training']);
	});

	it('from と at から、LP の節まで戻るリンクを作る', () => {
		const o = resolveLpOrigin('?from=/ai-development&at=partners');
		expect(o?.href).toBe('/ai-development#partners');
		expect(o?.label).toBe('One StepS オーダーメイドAI開発');
	});

	it('at がなくても、LP の先頭に戻れる', () => {
		expect(resolveLpOrigin('?from=/ai-for-training')?.href).toBe('/ai-for-training');
	});

	it('知らないパスや外部 URL は受け付けない', () => {
		expect(resolveLpOrigin('?from=https://evil.example')).toBeUndefined();
		expect(resolveLpOrigin('?from=//evil.example')).toBeUndefined();
		expect(resolveLpOrigin('?from=/kanri')).toBeUndefined();
		expect(resolveLpOrigin('')).toBeUndefined();
	});

	it('at に変な文字があれば、節の指定だけ捨てる', () => {
		expect(resolveLpOrigin('?from=/ai-development&at=x"><script>')?.href).toBe('/ai-development');
	});
});
