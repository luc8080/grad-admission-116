import { describe, expect, it } from 'vitest';
import { loadData } from '../src/lib/load';
import { enrolmentFor, offersOf } from '../src/lib/offers';

const data = loadData();
const find = (c: string, k: string) => data.P.find(p => p.c === c && p.p.includes(k))!;

describe('enrolment cutoff per program', () => {
  it('takes the school\'s first cutoff on or after the program\'s results', () => {
    const nthu = data.P.find(p => p.c === 'nthu')!; // results 4/2 → 複試正取 4/13–4/15, not 初試正取 3/18
    expect(enrolmentFor(nthu, data.M)?.en).toMatch(/^2027-04-15/);
    const ncku = data.P.filter(p => p.c === 'ncku').map(p => [p.fr, enrolmentFor(p, data.M)?.en]);
    for (const [fr, en] of ncku) expect(en! >= fr!).toBe(true);
  });
});

describe('squeezes', () => {
  it('flags a school that wants an answer before another school announces', () => {
    const a = data.P.find(p => p.c === 'ncku' && enrolmentFor(p, data.M)?.en.startsWith('2027-03-09'))!;
    const b = data.P.find(p => p.c === 'nthu')!;
    const { squeezes } = offersOf(data, [a, b]);
    expect(squeezes).toHaveLength(1);
    expect(squeezes[0].c).toBe('ncku');
    expect(squeezes[0].waiting.map(w => w.p.c)).toEqual(['nthu']);
  });
  it('is quiet when every result is out before the first cutoff', () => {
    const a = data.P.find(p => p.c === 'nthu')!;
    expect(offersOf(data, [a]).squeezes).toEqual([]);
  });
});
