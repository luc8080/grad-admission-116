import { describe, expect, it } from 'vitest';
import { RULES, englishPapers, englishRows, englishOther, paperErrors, typeTable } from '../src/lib/english';
import { extrasOf, loadData } from '../src/lib/load';

const rows = englishRows();
const by = (id: string) => rows.find(r => r.id === id)!;

describe('english overview (specs/english.md)', () => {
  it('ENG-01 lists seven schools in eight rows (政大心理系 and 輔諮 apart)', () => {
    expect(rows).toHaveLength(8);
    expect(new Set(rows.map(r => r.c))).toEqual(new Set(['ntu', 'nccu', 'ntnu', 'nthu', 'tku', 'nptu', 'ncnu']));
    expect(rows.filter(r => r.c === 'nccu').map(r => r.id).sort()).toEqual(['nccu-pcg', 'nccu-psy']);
  });
  it('ENG-02 台大 is a threshold (前 50%) at 1/30 13:40–15:20, with no score share', () => {
    const r = by('ntu');
    expect(r.how.map(h => h.text).join()).toContain('門檻：全系到考生前 50%');
    expect(r.how.map(h => h.text).join()).not.toMatch(/計分 ?約?\d|佔/);
    expect(r.time).toBe('1/30 13:40–15:20');
  });
  it('ENG-03 師大 threshold is mean minus one SD', () => {
    expect(by('ntnu').how.map(h => h.text).join()).toContain('不低於全系平均減 1 個標準差');
  });
  it('ENG-04 淡江 scores 20%, 屏東 about 16.7%', () => {
    expect(by('tku').how.map(h => h.text).join()).toContain('計分 20%');
    expect(by('nptu').how.map(h => h.text).join()).toContain('約 16.7%');
  });
  it('ENG-05 清大 says papers are not public and has no type table', () => {
    const r = by('nthu');
    expect(r.closed).toBe(true);
    expect(typeTable(r)).toBeNull();
  });
  it('ENG-06 every type-table cell comes from one english_papers.csv row', () => {
    const P = englishPapers();
    for (const r of rows) {
      const t = typeTable(r);
      if (!t) continue;
      for (const line of t.lines) for (const cell of line.cells) {
        if (!cell) continue;
        expect(P.filter(p => p.code === r.c && p.year === cell.year && p.section_type === line.type && p.seq === cell.seq), `${r.id} ${line.type} ${cell.year}`).toHaveLength(1);
      }
    }
  });
  it('ENG-07 共同考卷 marked for 台大, 政大心理系, 師大, 淡江; year headers link the official file', () => {
    expect(rows.filter(r => r.common).map(r => r.id).sort()).toEqual(['nccu-psy', 'ntnu', 'ntu', 'tku']);
    const t = typeTable(by('ncnu'))!;
    expect(t.years.every(y => y.url.startsWith('https://') && y.zip)).toBe(true);
    expect(typeTable(by('ntu'))!.years.every(y => /^https:\/\/[^/]+\.edu\.tw\//.test(y.url) && !y.zip)).toBe(true);
  });
  it('ENG-09 a paper whose section points do not add to 100 is an error', () => {
    expect(paperErrors(englishPapers())).toEqual([]);
    const bad = englishPapers().map(p => (p.code === 'tku' && p.year === '113' && p.seq === '1' ? { ...p, points_total: '30' } : p));
    expect(paperErrors(bad)).toEqual(['tku 113 英文: 90 ≠ 100']);
  });
  it('ENG-10 marks years whose paper name differs from the 116 paper', () => {
    const ntu = typeTable(by('ntu'))!;
    expect(ntu.years.map(y => y.other)).toEqual(['英文(B)', '英文(B)', '英文(B)']);
    expect(by('ntu').paper).toBe('英文(A)');
    expect(typeTable(by('nccu-psy'))!.years.map(y => y.other)).toEqual(['英文A', '', '']);
  });
  it('政大輔諮 has no table, only how English appears', () => {
    expect(typeTable(by('nccu-pcg'))).toBeNull();
    expect(new Set(by('nccu-pcg').within.map(x => x.year))).toEqual(new Set(['113', '114', '115']));
  });
  it('lists programs that look at English outside a written English paper', () => {
    const o = englishOther();
    const names = o.map(x => `${x.s} ${x.p}`).join('\n');
    for (const s of ['陽明交大', '中央', '成大', '清大']) expect(names).toContain(s);
    expect(o.find(x => x.c === 'nycu')!.how).toContain('口試');
    expect(o.find(x => x.c === 'ncku')!.how).toContain('書審');
  });
  it('every rule wording rests on phrases in that program’s exam_components row', () => {
    const X = extrasOf()!;
    for (const r of RULES) {
      const ps = loadData().P.filter(p => p.c === r.c && r.p.test(p.pr));
      expect(ps.length, r.text).toBeGreaterThan(0);
      for (const p of ps) {
        const blob = X[p.k].c.map(c => `${c.sj.map(s => `${s.t}(${s.w})`).join('；')} ${c.n}`).join(' ').replace(/\s+/g, '').replace(/\(\)/g, '');
        for (const src of r.src) expect(blob, `${p.s} ${p.p}: ${src}`).toContain(src.replace(/\s+/g, ''));
      }
    }
  });
});
