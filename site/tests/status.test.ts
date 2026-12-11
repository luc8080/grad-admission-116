import { describe, expect, it } from 'vitest';
import { loadData } from '../src/lib/load';
import { tasksOf } from '../src/lib/progress';
import { offersOf } from '../src/lib/offers';

const data = loadData();
const two = data.P.find(p => p.c === 'nthu' && p.p.includes('諮商'))!; // 初試 3/5, 口試 3/12, 放榜 4/2

describe('results status', () => {
  it('STATUS-01 初試未通過 drops the interview and final steps of that group only', () => {
    const other = data.P.find(p => p.c === 'ntu')!;
    const base = tasksOf(data, [two, other]);
    const t = tasksOf(data, [two, other], {}, { [two.k]: 'out1' });
    expect(base.some(x => x.id === `${two.k}|iv`)).toBe(true);
    expect(t.some(x => x.id === `${two.k}|iv`)).toBe(false);
    expect(t.some(x => x.id === `${two.k}|fr`)).toBe(false);
    expect(t.some(x => x.id === `${two.k}|we`)).toBe(true);
    expect(t.filter(x => x.id.startsWith(other.k)).length).toBe(base.filter(x => x.id.startsWith(other.k)).length);
  });
  it('STATUS-02 正取 adds the enrolment cutoff for that group', () => {
    const t = tasksOf(data, [two], {}, { [two.k]: 'admit' });
    const e = t.find(x => x.id === `${two.k}|enrol`)!;
    expect(e).toBeTruthy();
    expect(e.kind).toBe('deadline');
    expect(+e.d[1]).toBeGreaterThanOrEqual(+new Date(2027, 3, 2));
    expect(tasksOf(data, [two]).some(x => x.id.includes('|enrol'))).toBe(false);
  });
  it('OFFER-05 a group ruled out no longer forces an early decision, and an announced one is no longer waiting', () => {
    const all = offersOf(data, data.P);
    const q = all.squeezes[0];
    expect(q).toBeTruthy();
    const outAll = Object.fromEntries(q.mine.map(p => [p.k, 'out' as const]));
    expect(offersOf(data, data.P, outAll).squeezes.some(s => s.c === q.c && +s.byEnd === +q.byEnd)).toBe(false);
    const announced = Object.fromEntries(q.waiting.map(w => [w.p.k, 'admit' as const]));
    const r = offersOf(data, data.P, announced).squeezes.find(s => s.c === q.c && +s.byEnd === +q.byEnd);
    expect(r?.waiting.some(w => announced[w.p.k]) ?? false).toBe(false);
  });
});

describe('score review windows', () => {
  it('STATUS-03 every listed program has one, and a 初試未通過 mark adds the 初試 window as a step', () => {
    // 高醫應用心理學組：簡章只寫「心理系筆試」與「其餘系所」的複查時段，本組（無筆試）屬哪一種未明寫，不收（data/kmu_audit_2026-12-11.md）。
    const UNCLEAR = data.P.filter(p => p.c === 'kmu' && p.p.includes('應用')).map(p => p.k);
    expect(UNCLEAR).toHaveLength(1);
    expect(new Set(data.R!.map(r => r.k)).size).toBe(data.P.length - UNCLEAR.length);
    const ntu = data.P.find(p => p.c === 'ntu' && p.p.includes('臨床'))!;
    const t = tasksOf(data, [ntu], {}, { [ntu.k]: 'out1' }).find(x => x.id.startsWith(`${ntu.k}|review|初試`))!;
    expect(t.d[1].getDate()).toBe(12);
    expect(tasksOf(data, [ntu]).some(x => x.id.includes('|review'))).toBe(false);
  });
});

describe('round 11 review fixes', () => {
  it('STATUS-03 a review window that closes before results is listed without any mark, and dropped once marked admitted', () => {
    const p = data.P.find(p => p.c === 'nptu')!;
    expect(tasksOf(data, [p]).some(t => t.id.startsWith(`${p.k}|review|最終`))).toBe(true);
    expect(tasksOf(data, [p], {}, { [p.k]: 'admit' }).some(t => t.id.includes('|review'))).toBe(false);
  });
  it('STATUS-01 初試未通過 also drops steps meant only for those through to the interview', () => {
    const c = data.C!.find(x => /入圍複試者|通過初試者|初試通過者/.test(x.who))!;
    const p = data.P.find(p => p.k === c.k)!;
    const has = (st?: any) => tasksOf(data, [p], {}, st ? { [p.k]: st } : {}).some(t => t.id === `${p.k}|cs|${c.step}`);
    expect(has()).toBe(true);
    expect(has('out1')).toBe(false);
  });
  it('STATUS-02 備取 gets no 正取 enrolment cutoff', () => {
    expect(tasksOf(data, [two], {}, { [two.k]: 'wait' }).some(t => t.id.includes('|enrol'))).toBe(false);
  });
  it('STATUS-04 the admission ticket step keeps its whole printing window', () => {
    const p = data.P.find(p => p.c === 'ntnu')!;
    const t = tasksOf(data, [p]).find(t => t.id.startsWith('ntnu|admission_ticket'))!;
    expect(+t.d[1]).toBeGreaterThan(+t.d[0]);
  });
});

describe('round 11 second-pass fixes', () => {
  it('STATUS-03 初試未通過 at 清大 does not list the 複試 score review', () => {
    expect(tasksOf(data, [two], {}, { [two.k]: 'out1' }).some(t => t.id.startsWith(`${two.k}|review|最終`))).toBe(false);
    expect(tasksOf(data, [two], {}, { [two.k]: 'out1' }).some(t => t.id.startsWith(`${two.k}|review|初試`))).toBe(true);
  });
  it('OFFER-05 a group marked 備取 is not asked to decide by the 正取 cutoff', () => {
    const q = offersOf(data, data.P).squeezes[0];
    const w = Object.fromEntries(q.mine.map(p => [p.k, 'wait' as const]));
    expect(offersOf(data, data.P, w).squeezes.some(s => s.c === q.c && +s.byEnd === +q.byEnd)).toBe(false);
  });
});
