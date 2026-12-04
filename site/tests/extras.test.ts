import { describe, expect, it } from 'vitest';
import { extrasOf, loadData, splitSubjects } from '../src/lib/load';

describe('exam components', () => {
  it('splits subjects and their weights', () => {
    expect(splitSubjects('英文(20%)；教育心理學(40%)')).toEqual([{ t: '英文', w: '20%' }, { t: '教育心理學', w: '40%' }]);
    expect(splitSubjects('心理學方法(含統計、心理測驗)；變態心理學')).toEqual([{ t: '心理學方法(含統計、心理測驗)', w: '' }, { t: '變態心理學', w: '' }]);
    expect(splitSubjects('普通心理學(×1.5)')[0]).toEqual({ t: '普通心理學', w: '×1.5' });
  });
  it('covers every program and scored weights sum to 100', () => {
    const X = extrasOf()!;
    for (const p of loadData().P) {
      const x = X[p.k];
      expect(x, p.k).toBeTruthy();
      expect(x.r, p.k).toBeTruthy();
      const sum = x.c.filter(c => c.role === '計分').reduce((n, c) => n + +c.w, 0);
      expect(Math.abs(sum - 100), `${p.s} ${p.p}`).toBeLessThan(0.5);
    }
  });
});

describe('official links', () => {
  it('every school with programs has a verified .edu.tw link', async () => {
    const { linksOf } = await import('../src/lib/load');
    const L = linksOf();
    for (const s of loadData().schools) {
      expect(L[s.code]?.url, s.code).toMatch(/^https:\/\/[^/]+\.edu\.tw(\/|$)/);
    }
  });
});
