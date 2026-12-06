import { describe, expect, it } from 'vitest';
import { loadData } from '../src/lib/load';
import { foldedOf, listPhase, phaseOf } from '../src/lib/model';

const D = loadData();
const of = (c: string) => { const p = D.P.find(x => x.c === c); if (!p) throw new Error(c); return p; };
const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h);
const none = { examDays: [], ivDays: [], reviewEnds: [] };

describe('list phase and folded sections (specs/plan-phase.md)', () => {
  it('PLAN-01 a list whose registration has all closed is in exams, even while the site is still in registration', () => {
    expect(phaseOf(D, at(2026, 12, 20)).phase).toBe('reg');
    expect(listPhase(D, [of('ntu'), of('ccu')], at(2026, 12, 20))).toBe('exam');
  });
  it('PLAN-02 one group whose registration has not opened yet keeps the list in registration (銘傳)', () => {
    expect(listPhase(D, [of('mcu')], at(2026, 12, 20))).toBe('reg');
    expect(listPhase(D, [of('ntu'), of('mcu')], at(2026, 12, 20))).toBe('reg');
  });
  it('PLAN-01 after every exam and interview the list is in results', () => {
    expect(listPhase(D, [of('ntu')], at(2027, 1, 30))).toBe('exam');
    expect(listPhase(D, [of('ntu')], at(2027, 1, 31))).toBe('result');
  });
  it('PLAN-03 報考花費 folds only when every group in the list has closed registration', () => {
    expect(foldedOf(D, [of('ntu'), of('ntnu')], at(2026, 12, 20), none).has('cost')).toBe(true);
    expect(foldedOf(D, [of('ntu'), of('fju')], at(2026, 12, 20), none).has('cost')).toBe(false);
  });
  it('PLAN-04 exam sections fold the day after the last exam day, not on it', () => {
    const x = { ...none, examDays: ['2027-01-27', '2027-01-30'] };
    const on = foldedOf(D, [of('ntu')], at(2027, 1, 30, 23), x), after = foldedOf(D, [of('ntu')], at(2027, 1, 31, 0), x);
    for (const k of ['clash', 'travel', 'exams'] as const) { expect(on.has(k)).toBe(false); expect(after.has(k)).toBe(true); }
  });
  it('PLAN-04 a list with no written exam folds 筆試時段', () => {
    expect(foldedOf(D, [of('fju')], at(2026, 12, 20), none).has('exams')).toBe(true);
  });
  it('PLAN-05 口試撞期 folds once every clash date has passed', () => {
    const x = { ...none, examDays: ['2027-04-01'], ivDays: ['2027-03-06', '2027-03-12'] };
    expect(foldedOf(D, [of('ntu')], at(2027, 3, 12), x).has('ivclash')).toBe(false);
    expect(foldedOf(D, [of('ntu')], at(2027, 3, 13), x).has('ivclash')).toBe(true);
    expect(foldedOf(D, [of('ntu')], at(2027, 3, 13), { ...x, ivDays: [] }).has('ivclash')).toBe(false);
  });
  it('PLAN-06 成績複查 folds once every review window has ended, to the minute', () => {
    const x = { ...none, examDays: ['2027-04-01'], reviewEnds: ['2027-03-12 17:00', '2027-03-15'] };
    expect(foldedOf(D, [of('ntu')], at(2027, 3, 15, 23), x).has('review')).toBe(false);
    expect(foldedOf(D, [of('ntu')], at(2027, 3, 16, 0), x).has('review')).toBe(true);
  });
  it('PLAN-07 nothing else ever folds', () => {
    const f = foldedOf(D, [of('ntu')], at(2027, 7, 1), { examDays: ['2027-01-30'], ivDays: ['2027-03-01'], reviewEnds: ['2027-03-12'] });
    expect([...f].sort()).toEqual(['clash', 'cost', 'exams', 'ivclash', 'review', 'travel']);
  });
});
