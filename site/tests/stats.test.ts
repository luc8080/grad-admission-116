import { describe, expect, it } from 'vitest';
import { statsOf } from '../src/lib/stats';

const S = statsOf();
const rows = Object.values(S).flat();

describe('admission statistics', () => {
  it('has rows and sane counts', () => {
    expect(rows.length).toBeGreaterThan(50);
    for (const r of rows) if (r.admitted && r.applicants) expect(+r.admitted, `${r.code} ${r.year}`).toBeLessThanOrEqual(+r.applicants);
  });
  it('admission rates match admitted ÷ applicants', () => {
    for (const r of rows) if (r.admit_rate && r.admitted && r.applicants)
      expect(Math.abs(+r.admitted / +r.applicants * 100 - +r.admit_rate), `${r.code} ${r.program} ${r.year}`).toBeLessThan(0.01);
  });
  it('one row per program and year', () => {
    for (const [k, rs] of Object.entries(S)) expect(new Set(rs.map(r => r.year)).size, k).toBe(rs.length);
  });
});
