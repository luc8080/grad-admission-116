import { describe, expect, it } from 'vitest';
import { englishPapers, trendErrors, trendsOf, weightCharts } from '../src/lib/english';

const charts = weightCharts();
const pct = (c: (typeof charts)[number], y: string) => Object.fromEntries((c.years.find(x => x.year === y)?.segs || []).map(s => [s.type, s.pct]));

describe('english trends (specs/english-trends.md)', () => {
  it('TREND-01 台大英文(A): printed weights for 113, item shares for 115 marked as estimated', () => {
    const a = charts.find(c => c.c === 'ntu' && c.paper === '英文(A)')!;
    expect(a.years.map(y => y.year)).toEqual(['113', '114', '115']);
    expect(pct(a, '113')).toEqual({ 字彙: 20, 文法: 20, 克漏字: 32, 閱讀測驗: 28 });
    expect(pct(a, '115')).toEqual({ 字彙: 68, 克漏字: 10, 閱讀測驗: 22 });
    expect(a.years.map(y => y.est)).toEqual([false, false, true]);
  });
  it('TREND-02 every bar adds up to 100 (±1 for rounding)', () => {
    for (const c of charts) for (const y of c.years) {
      const s = y.segs.reduce((n, x) => n + x.pct, 0);
      expect(Math.abs(s - 100), `${c.c} ${c.paper} ${y.year}`).toBeLessThanOrEqual(1);
    }
  });
  it('TREND-03 eight charts in the overview order, 清大 closed, no 政大輔諮', () => {
    expect(charts.map(c => `${c.c}|${c.paper}`)).toEqual(['tku|英文', 'nccu|英文B', 'nptu|英文', 'nthu|英文', 'ncnu|英文', 'ntu|英文(A)', 'ntu|英文(B)', 'ntnu|英文']);
    expect(charts.find(c => c.c === 'nthu')!.closed).toBe(true);
    expect(charts.find(c => c.c === 'nccu')!.years.map(y => y.paper)).toEqual(['英文A', '英文B', '英文B']);
  });
  it('TREND-04 a claim without evidence or checked, or with an unknown paper, is an error', () => {
    const P = englishPapers();
    const ok = { id: 'x', scope: 'ntu|英文(A)', claim: 'c', evidence: '113-8.pdf p.2', checked: '2026-12-06' };
    expect(trendErrors([ok, { ...ok, id: 'all', scope: 'all' }], P)).toEqual([]);
    expect(trendErrors([{ ...ok, evidence: '' }], P)).toEqual(['x: no evidence']);
    expect(trendErrors([{ ...ok, checked: '' }], P)).toEqual(['x: not checked']);
    expect(trendErrors([{ ...ok, scope: 'ntu|英文(C)' }], P)).toEqual(['x: no paper ntu|英文(C)']);
  });
  it('TREND-05 cross-school claims and per-paper notes load from the CSV', () => {
    const t = trendsOf();
    expect(t.all.length).toBeGreaterThanOrEqual(3);
    for (const k of Object.keys(t.by)) expect(charts.some(c => `${c.c}|${c.paper}` === k), k).toBe(true);
  });
});
