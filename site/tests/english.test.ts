import { describe, expect, it } from 'vitest';
import { RULES, englishPapers, englishRows, englishOther, paperErrors, typeTables } from '../src/lib/english';
import { extrasOf, loadData } from '../src/lib/load';

const rows = englishRows();
const by = (id: string) => rows.find(r => r.id === id)!;

describe('english overview (specs/english.md)', () => {
  it('ENG-01 lists eight schools in nine rows (政大心理系 and 輔諮 apart)', () => {
    expect(rows).toHaveLength(9);
    expect(new Set(rows.map(r => r.c))).toEqual(new Set(['ntu', 'nccu', 'ntnu', 'nthu', 'tku', 'nptu', 'ncnu', 'scu']));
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
    expect(typeTables(r)).toEqual([]);
  });
  it('ENG-06 every type-table cell comes from one english_papers.csv row', () => {
    const P = englishPapers();
    for (const r of rows) {
      for (const t of typeTables(r)) for (const line of t.lines) for (const cell of line.cells) {
        if (!cell) continue;
        const hit = P.filter(p => p.code === r.c && p.year === cell.year && p.paper === cell.paper && p.section_type === line.type);
        expect(hit.map(p => p.seq), `${r.id} ${line.type} ${cell.year}`).toEqual(cell.seqs);
        expect(hit.reduce((n, p) => n + +p.items, 0)).toBe(cell.items);
      }
    }
  });
  it('ENG-07 共同考卷 marked for 台大, 政大心理系, 師大, 淡江; year headers link the official file', () => {
    expect(rows.filter(r => r.common).map(r => r.id).sort()).toEqual(['nccu-psy', 'ntnu', 'ntu', 'tku']);
    const [t] = typeTables(by('ncnu'));
    expect(t.years.every(y => y.url.startsWith('https://') && y.zip)).toBe(true);
    for (const x of typeTables(by('ntu'))) expect(x.years.every(y => /^https:\/\/[^/]+\.edu\.tw\//.test(y.url) && !y.zip)).toBe(true);
  });
  it('ENG-09 a paper whose section points do not add to 100 is an error', () => {
    expect(paperErrors(englishPapers())).toEqual([]);
    const bad = englishPapers().map(p => (p.code === 'tku' && p.year === '113' && p.seq === '1' ? { ...p, points_total: '30' } : p));
    expect(paperErrors(bad)).toEqual(['tku 113 英文: 90 ≠ 100']);
    const part = englishPapers().map(p => (p.code === 'tku' && p.year === '113' && p.seq === '2' ? { ...p, points_total: '' } : p));
    expect(paperErrors(part)).toEqual(['tku 113 英文: points only partly filled']);
    expect(englishPapers().filter(p => p.code === 'ntu' && p.year === '115' && p.paper === '英文(A)').every(p => !p.points_total)).toBe(true);
  });
  it('ENG-10 marks years whose paper name differs from the 116 paper', () => {
    expect(typeTables(by('nccu-psy')).map(t => t.years.map(y => y.other))).toEqual([['英文A', '', '']]);
  });
  it('ENG-11 台大 shows 英文(A) (116) first and 英文(B) (113–115) beside it; unprinted points show items only', () => {
    expect(by('ntu').paper).toBe('英文(A)');
    const [a, b] = typeTables(by('ntu'));
    expect([a.paper, a.title]).toEqual(['英文(A)', '116 學年度考這份']);
    expect([b.paper, b.title]).toEqual(['英文(B)', '113–115 學年度考這份']);
    expect(a.years.every(y => !y.other) && b.years.every(y => !y.other)).toBe(true);
    const voc = a.lines.find(l => l.type === '字彙')!;
    expect(voc.cells.map(c => c && c.text)).toEqual(['10 題／20%', '20 題／40%', '34 題']);
  });
  it('政大輔諮 has no table, only how English appears', () => {
    expect(typeTables(by('nccu-pcg'))).toEqual([]);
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
