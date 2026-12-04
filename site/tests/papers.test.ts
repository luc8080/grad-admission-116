import { describe, expect, it } from 'vitest';
import { papersOf } from '../src/lib/papers';
import { loadData } from '../src/lib/load';

const X = papersOf();
describe('past papers', () => {
  it('has one row per school', () => {
    for (const s of loadData().schools) expect(X[s.code], s.code).toBeTruthy();
  });
  it('links only verified pages, all official https', () => {
    for (const x of Object.values(X)) {
      if (x.status === 'ok') expect(x.url, x.code).toMatch(/^https:\/\/[^/]+\.edu\.tw\//);
      if (x.status === 'not_found' || x.status === 'unverified') expect(x.url, x.code).toBe('');
    }
  });
});
