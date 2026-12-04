import { describe, expect, it } from 'vitest';
import { careers } from '../src/lib/careers';
import { loadData } from '../src/lib/load';

const C = careers();
const codes = new Set(loadData().schools.map(s => s.code));

describe('careers data', () => {
  it('county counts add up to the national total each year', () => {
    for (const kind of ['臨床心理師', '諮商心理師']) {
      const years = new Set(C.practitioners.filter(r => r.kind === kind && r.region !== '全國').map(r => r.year));
      for (const y of years) {
        const nat = +C.practitioners.find(r => r.kind === kind && r.year === y && r.region === '全國')!.count;
        const sum = C.practitioners.filter(r => r.kind === kind && r.year === y && r.region !== '全國').reduce((s, r) => s + +r.count, 0);
        expect(sum, `${kind} ${y}`).toBe(nat);
      }
    }
  });
  it('exam pass rates match passed ÷ attendees', () => {
    expect(C.exam.length).toBeGreaterThan(0);
    for (const r of C.exam) expect(Math.abs(+r.passed / +r.attendees * 100 - +r.pass_rate), `${r.year} ${r.sitting} ${r.kind}`).toBeLessThan(0.01);
  });
  it('outcome links point to known schools on .edu.tw', () => {
    for (const o of C.outcomes) { expect(codes.has(o.code), o.code).toBe(true); expect(o.url).toMatch(/^https:\/\/[^/]+\.edu\.tw(\/|$)/); }
  });
  it('salary rows name the merged occupation', () => {
    for (const r of C.salary) expect(r.occupation).toContain('263590');
  });
});
