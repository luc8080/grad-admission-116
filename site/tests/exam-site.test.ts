import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { DATA_DIR, loadData, siteRowError } from '../src/lib/load';
import { siteBase, siteNote, siteText } from '../src/lib/model';

const D = loadData();
const by = (c: string, part: string) => {
  const p = D.P.find(x => x.c === c && x.pr.includes(part));
  if (!p) throw new Error(`no ${c} ${part}`);
  return p;
};
const line = (c: string, part: string) => { const p = by(c, part); return siteBase(p) + siteNote(p); };

describe('exam sites (specs/exam-site.md)', () => {
  it('SITE-01 成大行醫所：確認並繳費後不能更改', () => {
    expect(line('ncku', '行為醫學')).toContain('台南、台北考區擇一（確認並繳費後不能更改；口試仍在本校）');
  });
  it('SITE-02 中正心理系：確認報名資料後不能更改，沒有口試就不提口試', () => {
    const t = line('ccu', '心理學系碩士班');
    expect(t).toContain('確認報名資料後不能更改');
    expect(t).not.toContain('口試');
  });
  it('SITE-03 臺大：完成報名後不能更改；只有臨床組提口試', () => {
    expect(line('ntu', '臨床心理學組')).toContain('完成報名後不能更改；口試仍在本校');
    expect(line('ntu', '一般心理學甲組')).toContain('完成報名後不能更改');
    expect(line('ntu', '一般心理學甲組')).not.toContain('口試');
  });
  it('SITE-04 東華諮商組：報名截止後不能更改；口試仍在本校', () => {
    expect(line('ndhu', '諮商心理學組')).toContain('報名截止後不能更改；口試仍在本校');
  });
  it('SITE-05 彰師：兩個考區、簡章未寫明怎麼選，不寫擇一或報名時選定', () => {
    const t = line('ncue', '輔導與諮商學系碩士班');
    expect(t).toContain('彰化、新北兩個考區');
    expect(t).toContain('簡章未寫明怎麼選');
    expect(t).not.toMatch(/擇一|報名時選定/);
  });
  it('SITE-06 考區選單：臺大帶「報名時選定」，彰師不帶', () => {
    expect(by('ntu', '臨床心理學組').wl).toBe('submit');
    expect(by('ncue', '輔導與諮商學系碩士班').wl).toBe('unclear');
  });
  it('SITE-07 choose=yes 沒有 lock、choose=no 卻有 lock 都擋下', () => {
    expect(siteRowError({ choose: 'yes', lock: '' })).toBeTruthy();
    expect(siteRowError({ choose: 'no', lock: 'pay' })).toBeTruthy();
    expect(siteRowError({ choose: 'unclear', lock: 'pay' })).toBeTruthy();
    expect(siteRowError({ choose: 'yes', lock: 'whenever' })).toBeTruthy();
    expect(siteRowError({ choose: 'yes', lock: 'pay' })).toBe('');
    expect(siteRowError({ choose: 'unclear', lock: 'unclear' })).toBe('');
    expect(siteRowError({ choose: '', lock: '' })).toBe('');
  });
  it('SITE-07 loadData stops on a choose=yes row without lock', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ga116-site-'));
    cpSync(DATA_DIR, dir, { recursive: true });
    const f = join(dir, 'exam_sites.csv');
    writeFileSync(f, readFileSync(f, 'utf8').replace(',yes,pay,', ',yes,,'));
    vi.stubEnv('DATA_DIR', dir);
    vi.resetModules();
    try {
      const m = await import('../src/lib/load');
      expect(() => m.loadData()).toThrow(/exam_sites\.csv row \d+: choose=yes needs lock/);
    } finally { vi.unstubAllEnvs(); vi.resetModules(); }
  });
});

describe('siteText / siteNote on small fake programs', () => {
  const two = [{ city: '台北', rg: '北' }, { city: '台南', rg: '南' }] as const;
  const p = (o: object) => ({ ws: [...two], wl: 'pay', iv: '', city: '台北', ...o }) as never;
  it('SITE-01 SITE-02 SITE-03 lock words and 口試 only with an interview date', () => {
    expect(siteNote(p({}))).toBe('（確認並繳費後不能更改）');
    expect(siteNote(p({ wl: 'deadline', iv: '2027-03-12' }))).toBe('（報名截止後不能更改；口試仍在本校）');
    expect(siteNote(p({ iv: '無' }))).not.toContain('口試');
  });
  it('SITE-06 siteText keeps 報名時選定 only for a real choice', () => {
    expect(siteText(p({}))).toBe('台北、台南考區擇一（報名時選定）');
    expect(siteText(p({ wl: 'unclear' }))).not.toContain('報名時選定');
  });
  it('SITE-05 unclear: two 考區, no 擇一', () => {
    expect(siteText(p({ wl: 'unclear' }))).toBe('台北、台南兩個考區');
    expect(siteNote(p({ wl: 'unclear', iv: '2027-03-26' }))).toBe('（簡章未寫明怎麼選，請洽招生組；口試仍在本校）');
  });
  it('single site: city only, no bracket', () => {
    expect(siteText(p({ ws: [{ city: '嘉義', rg: '南' }], wl: '' }))).toBe('嘉義');
    expect(siteNote(p({ ws: [{ city: '嘉義', rg: '南' }], wl: '' }))).toBe('');
  });
});
