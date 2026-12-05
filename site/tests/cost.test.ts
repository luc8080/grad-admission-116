import { describe, expect, it } from 'vitest';
import { feesOf, loadData } from '../src/lib/load';
import { parseFee } from '../src/lib/fees';
import { costOf } from '../src/lib/cost';
import type { Region } from '../src/lib/model';

const data = loadData();
const fees = feesOf();
const regionOf: Record<string, Region> = {};
for (const p of data.P) { regionOf[p.city] = p.rg; for (const w of p.ws) regionOf[w.city] = w.rg; }
const find = (c: string, k: string) => data.P.find(p => p.c === c && p.p.includes(k))!;

describe('fees', () => {
  it('has a fee for every program', () => {
    expect(data.P.filter(p => !fees[p.k]).map(p => p.s + p.p)).toEqual([]);
  });
  it('separates the interview fee from the registration fee', () => {
    expect(parseFee('1300元；面試者另繳面試(複試)費1000元')).toMatchObject({ base: 1300, second: 1000 });
    expect(parseFee('初試1200元；複試800元')).toMatchObject({ base: 1200, second: 800 });
    expect(parseFee('1500元（複試不另收費）')).toMatchObject({ base: 1500, second: 0 });
    expect(parseFee('2100元（基本費1300元+口試費800元）')).toMatchObject({ base: 2100, second: 0 });
    expect(parseFee('800元（另複試費500元，口試當天以郵局匯票繳交）')).toMatchObject({ base: 800, second: 500 });
  });
  it('keeps discounts as words', () => {
    expect(parseFee('1300元（同時報考本校2所組以上者第2所組起各可申請退費300元，須於2/18前填退費申請表）')!.note).toContain('退費300元');
  });
});

describe('trips', () => {
  const ntu = find('ntu', '臨床'), ncku = find('ncku', '行為醫學'), nckuIv = find('ncku', '心理學系碩士班甲組');
  it('needs no trip for an exam in the home city', () => {
    expect(costOf([ntu], fees, '台北', regionOf).examTrips).toEqual([]);
    expect(costOf([ntu], fees, '新北', regionOf).examTrips).toEqual([]); // one metro area
  });
  it('counts a far exam as a trip with a night before each exam day', () => {
    const c = costOf([ncku], fees, '台北', regionOf);
    expect(c.examTrips).toHaveLength(1);
    expect(c.examTrips[0].far).toBe(true);
    expect(c.examTrips[0].nights).toBe(c.examTrips[0].days.length);
  });
  it('adds up registration fees and interview fees separately', () => {
    const c = costOf([ntu, ncku], fees, '台北', regionOf);
    expect(c.base).toBe(1500 + 1300);
    expect(c.second).toBe(500);
  });
  it('counts interviews separately, and a date range as one undated trip', () => {
    const c = costOf([ncku, nckuIv], fees, '台北', regionOf);
    expect(c.ivTrips.find(t => t.undated)?.days).toHaveLength(1); // 行醫所 3/11–3/22: the department picks the day
    expect(c.ivTrips.some(t => !t.undated && t.days[0] === '2027-01-08')).toBe(true);
  });
  it('merges two schools tested the same day in the same city into one trip', () => {
    const c = costOf([ntu, find('ntunhs', '諮商')], fees, '台中', regionOf); // both 1/30 in 台北
    expect(c.examTrips).toHaveLength(1);
    expect(c.examTrips[0].who.sort()).toEqual(['北護', '台大'].sort());
  });
});

describe('fee text with full-width parentheses', () => {
  it('reads 政大\'s 面試（複試）費 after loading', () => {
    const f = feesOf();
    expect(f[find('nccu', '輔導與諮商').k].second).toBe(1000);
    expect(f[find('nccu', '臨床組').k].second).toBe(1000);
  });
});

describe('same-day exam and interview', () => {
  it('counts 慈濟 written exam and interview on one day in 花蓮 as one trip', () => {
    const tcu = data.P.find(p => p.c === 'tcu' && p.p.includes('臨床'))!;
    const co = costOf([tcu], feesOf(), '台北', regionOf);
    expect(co.examTrips).toHaveLength(1);
    expect(co.ivTrips).toHaveLength(0);
    expect(co.examTrips[0].iv).toEqual(['慈濟']);
  });
});
