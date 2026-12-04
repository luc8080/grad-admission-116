import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { eligibilityOf } from '../src/lib/eligibility';
import { DATA_DIR, loadData } from '../src/lib/load';

const E = eligibilityOf();
const { P } = loadData();

describe('program eligibility', () => {
  it('covers every program', () => {
    for (const p of P) expect(E[p.k], `${p.s} ${p.p}`).toBeTruthy();
  });
  it('keeps notes consistent with the category', () => {
    for (const [k, e] of Object.entries(E)) {
      if (e.remedial_credits_max) expect(e.bg === 'threshold' || e.bg.startsWith('remedial'), k).toBe(true);
      if (e.bg === 'threshold') expect(e.threshold_note, k).not.toBe('');
      if (e.bg === 'none') expect(e.remedial_note + e.threshold_note, k).toBe('');
      if (e.equiv !== 'moe_default' && e.equiv !== 'no_art7') expect(e.equiv_note || e.equiv === 'degree_only', k).toBeTruthy();
    }
  });
  // The brochure text is not in the repo (copyright); check the cited lines locally only.
  const TEXT = DATA_DIR + '../text/';
  it.skipIf(!existsSync(TEXT))('cites lines that exist in the brochure text', () => {
    for (const e of Object.values(E)) {
      let file = '';
      for (const part of e.source.split(';')) {
        const m = /^(?:(text\/[a-z]+\.txt):)?(\d+)$/.exec(part)!;
        if (m[1]) file = m[1];
        const lines = readFileSync(DATA_DIR + '../' + file, 'utf8').split('\n');
        expect(+m[2], `${e.code} ${part}`).toBeLessThanOrEqual(lines.length);
        expect(lines[+m[2] - 1].trim(), `${e.code} ${part}`).not.toBe('');
      }
    }
  });
});
