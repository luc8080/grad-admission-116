import { describe, expect, it } from 'vitest';
import { loadData } from '../src/lib/load';
import { blocks, clashes, fspan, seasonPos, sessionsOf, span, type Program } from '../src/lib/model';

const data = loadData();
const sess = sessionsOf(data);
const find = (c: string, part: string) => data.P.find(p => p.c === c && p.p.includes(part))!;

describe('data', () => {
  it('loads every program with a unique stable key', () => {
    expect(data.P.length).toBe(62);
    expect(new Set(data.P.map(p => p.k)).size).toBe(data.P.length);
    for (const p of data.P) expect(p.k).toMatch(/^[a-z]+[0-9a-f]{5}$/);
  });
  it('keeps the keys used by share links from the prototype', () => {
    expect(find('ntu', '臨床').k).toBe('ntu0488c');
    expect(find('ntunhs', '諮商').k).toBe('ntunhs5cf99');
  });
  it('gives every program with a written exam at least one timetable row', () => {
    for (const p of data.P.filter(p => span(p.we))) expect(sess[p.id]?.length, p.p).toBeGreaterThan(0);
  });
  it('has every timetable date inside its program written-exam span', () => {
    for (const t of data.T) {
      const s = span(data.P[t.id].we)!;
      const d = new Date(t.d + 'T00:00:00');
      expect(d >= s[0] && d <= s[1], `${data.P[t.id].p} ${t.d}`).toBe(true);
    }
  });
});

describe('clashes', () => {
  it('finds the 1/26 clash between 師大諮商 and 中原臨床', () => {
    const cl = clashes([find('ntnu', '諮商心理學組'), find('cycu', '臨床')], sess);
    expect(cl).toHaveLength(1);
    expect(cl[0].d).toBe('2027-01-26');
    expect(cl[0].unknown).toBe(false);
  });
  it('finds the 1/30 clash between 台大臨床 and 北護諮商', () => {
    const cl = clashes([find('ntu', '臨床'), find('ntunhs', '諮商')], sess);
    expect(cl.map(c => c.d)).toEqual(['2027-01-30']);
  });
  it('reports no clash for programs on different days', () => {
    expect(clashes([find('ntu', '臨床'), find('ntnu', '諮商心理學組')], sess)).toEqual([]);
  });
  it('marks a clash as unknown when one side has no published times', () => {
    const fake: Program = { ...find('ntu', '臨床'), id: 9999, k: 'zzz00000', we: '2027-01-30' };
    const cl = clashes([find('ntunhs', '諮商'), fake], sess);
    expect(cl[0].unknown).toBe(true);
  });
  it('turns a day without timetable into one 08:00–18:00 block', () => {
    const b = blocks({ ...find('ntu', '臨床'), we: '2027-02-01' }, []);
    expect(b).toEqual([{ id: find('ntu', '臨床').id, d: '2027-02-01', a: 480, b: 1080, u: true, sj: '時段未公告' }]);
  });
});

describe('dates', () => {
  it('formats single days and spans', () => {
    expect(fspan('2027-03-05')).toBe('3/5');
    expect(fspan('2027-03-11~2027-03-22')).toBe('3/11–3/22');
    expect(fspan('無')).toBe('無');
  });
  it('places dates on the season axis', () => {
    expect(seasonPos(new Date(2026, 10, 1))).toBe(0);
    expect(seasonPos(new Date(2030, 0, 1))).toBe(100);
  });
});
