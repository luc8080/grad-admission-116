import { describe, expect, it } from 'vitest';
import { loadData } from '../src/lib/load';
import { enrolmentFor, enrolmentsFor, offersOf } from '../src/lib/offers';

const data = loadData();
const find = (c: string, k: string) => data.P.find(p => p.c === c && p.p.includes(k))!;

describe('enrolment cutoff per program', () => {
  it('OFFER-01 takes the school\'s first cutoff on or after the program\'s results', () => {
    const nthu = data.P.find(p => p.c === 'nthu')!; // results 4/2 → 複試正取 4/13–4/15, not 初試正取 3/18
    expect(enrolmentFor(nthu, data.M)?.en).toMatch(/^2027-04-15/);
    const ncku = data.P.filter(p => p.c === 'ncku').map(p => [p.fr, enrolmentFor(p, data.M)?.en]);
    for (const [fr, en] of ncku) expect(en! >= fr!).toBe(true);
  });
});

describe('squeezes', () => {
  it('OFFER-02 flags a school that wants an answer before another school announces', () => {
    const a = data.P.find(p => p.c === 'ncku' && enrolmentFor(p, data.M)?.en.startsWith('2027-03-09'))!;
    const b = data.P.find(p => p.c === 'nthu')!;
    const { squeezes } = offersOf(data, [a, b]);
    expect(squeezes).toHaveLength(1);
    expect(squeezes[0].c).toBe('ncku');
    expect(squeezes[0].waiting.map(w => w.p.c)).toEqual(['nthu']);
  });
  it('OFFER-03 is quiet when every result is out before the first cutoff', () => {
    const a = data.P.find(p => p.c === 'nthu')!;
    expect(offersOf(data, [a]).squeezes).toEqual([]);
  });
});

describe('all enrolment steps after results', () => {
  it('OFFER-04 adds later required steps but not other batches', () => {
    const steps = (c: string, k: string) => enrolmentsFor(find(c, k), data.M).map(m => (m.en || m.st).slice(0, 10));
    expect(steps('ntue', '心理與諮商')).toEqual(['2027-03-24', '2027-07-31']); // 第二階段入學報到
    expect(steps('ncue', '輔導與諮商學系碩士班')).toEqual(['2027-04-19', '2027-05-07']);
    expect(steps('ncue', '復健諮商')).toEqual(['2027-04-19', '2027-05-05']);
    expect(steps('cycu', '臨床')).toEqual(['2027-03-24', '2027-03-30']);
    expect(steps('ncku', '行為醫學')).toEqual(['2027-04-08', '2027-07-28']); // 第二梯次 then 正本驗證; never 第一梯次 too
    expect(steps('utaipei', '諮商組')).toEqual(['2027-04-07', '2027-07-08']);
    const ccu = data.P.filter(p => p.c === 'ccu').map(p => enrolmentsFor(p, data.M).map(m => (m.en || m.st).slice(0, 10)).join());
    expect(ccu.every(s => s === '2027-03-22,2027-04-09' || s === '2027-04-23,2027-04-29')).toBe(true);
    expect(steps('cgu', '臨床')).toEqual(['2027-04-12']);
  });
  it('OFFER-04 puts later steps on the offers rows', () => {
    const r = offersOf(data, [find('ntue', '心理與諮商')]).rows[0];
    expect(r.later.map(m => m.en.slice(0, 10))).toEqual(['2027-07-31']);
  });
});
