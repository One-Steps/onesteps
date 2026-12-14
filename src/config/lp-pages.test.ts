import { describe, expect, it } from 'vitest';
import { lpPages, resolveLpOrigin } from './lp-pages';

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
