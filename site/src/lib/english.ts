// English written exams across schools (specs/english.md), build-time only.
// Rules: how English counts comes from exam_components.csv (each wording below carries a phrase that must appear in that
// program's components; tests check it); the 116 sitting from exam_timetable.csv; past paper structure from
// data/english_papers.csv (structure only: section type, items, points, as printed; never question text).
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { DATA_DIR, extrasOf, loadData, read } from './load';
import { papersOf, type Paper } from './papers';

const URL = /^https:\/\/[^/]+\.edu\.tw\/\S*$/;
const Row = z.object({
  code: z.string(), year: z.string().regex(/^\d{3}$/), paper: z.string().min(1), source_url: z.string().regex(URL, 'https .edu.tw url'),
  page: z.string(), answer_mode: z.enum(['劃卡', '作答卷', '混合', '未載']), seq: z.string().regex(/^\d+$/),
  section_type: z.enum(['字彙', '文法', '克漏字', '閱讀測驗', '段落排序/句子填空', '中譯英', '英譯中', '作文', '摘要', '其他']),
  items: z.string().regex(/^\d+$/), points_each: z.string(), points_total: z.string().regex(/^(\d+)?$/), note: z.string(), checked: z.string(),
});
export type EnglishPaper = z.infer<typeof Row>;

/** 輔導與諮商（含英文）: English sits inside a 輔諮 paper, so it has no sections to add up. */
const WITHIN = '輔導與諮商';
const pct = (p: EnglishPaper[]) => p.some(x => x.note.includes('卷面只印百分比'));

/** Papers whose section points do not add up to 100 (the 輔諮 paper is skipped; a paper printed with no points at all is fine). */
export function paperErrors(rows: EnglishPaper[]): string[] {
  const by = new Map<string, EnglishPaper[]>();
  for (const r of rows) if (r.paper !== WITHIN) by.set(`${r.code} ${r.year} ${r.paper}`, [...(by.get(`${r.code} ${r.year} ${r.paper}`) || []), r]);
  const out: string[] = [];
  for (const [k, xs] of by) {
    const filled = xs.filter(x => x.points_total !== '');
    if (!filled.length) continue;
    if (filled.length < xs.length) { out.push(`${k}: points only partly filled`); continue; }
    const sum = xs.reduce((n, x) => n + +x.points_total, 0);
    if (sum !== 100) out.push(`${k}: ${sum} ≠ 100`);
  }
  return out;
}

let cache: EnglishPaper[] | null = null;
export function englishPapers(): EnglishPaper[] {
  if (cache) return cache;
  if (!existsSync(DATA_DIR + 'english_papers.csv')) return (cache = []);
  const codes = new Set(loadData().schools.map(s => s.code));
  const rows = read('english_papers.csv').map((r, i) => {
    const v = Row.safeParse(r);
    if (!v.success) throw new Error(`english_papers.csv row ${i + 2}: ${v.error.issues.map(x => `${x.path.join('.')} ${x.message}`).join(', ')}`);
    if (!codes.has(v.data.code)) throw new Error(`english_papers.csv row ${i + 2}: school ${v.data.code} not in schools.csv`);
    return v.data;
  });
  const bad = paperErrors(rows);
  if (bad.length) throw new Error(`english_papers.csv: section points must add up to 100: ${bad.join('; ')}`);
  return (cache = rows);
}

/** How English counts, per program (school code + part of the program name); `src` must appear in its exam_components row. */
export const RULES: { c: string; p: RegExp; text: string; src: string[] }[] = [
  { c: 'tku', p: /教育心理與諮商/, text: '計分 20%', src: ['英文(20%)'] },
  { c: 'nccu', p: /實驗與發展/, text: '計分約 18%，另設門檻：全系到考生前 70%', src: ['英文B約佔18%', '前70%'] },
  { c: 'nccu', p: /社會與人格|工業與組織/, text: '計分約 18%，另設門檻：全系到考生前 50%', src: ['英文B約佔18%', '前50%'] },
  { c: 'nccu', p: /臨床組/, text: '門檻：全系到考生前 50%，不計分', src: ['前50%', '不列入總分'] },
  { c: 'nccu', p: /輔導與諮商碩士學位學程/, text: '含在「輔導與諮商（含英文）」一科內，這科佔 17%', src: ['輔導與諮商（含英文）(17%)'] },
  { c: 'nptu', p: /諮商與輔導組/, text: '計分約 16.7%', src: ['英文×0.5', '16.7%'] },
  { c: 'nthu', p: /丙組/, text: '計分 12.5%（佔初試 25%）', src: ['英文12.5%', '英文(25%)'] },
  { c: 'nthu', p: /甲組/, text: '計分 8%（佔初試 20%）', src: ['英文8%', '英文(20%)'] },
  { c: 'ncnu', p: /輔導與諮商碩士班/, text: '計分 10%', src: ['英文(10%)'] },
  { c: 'scu', p: /A組/, text: '計分 10%', src: ['英文×10%'] },
  { c: 'ntu', p: /心理學系/, text: '門檻：全系到考生前 50%，不計分', src: ['前50%', '不計入總分'] },
  { c: 'ntnu', p: /教育心理與輔導/, text: '門檻：不低於全系平均減 1 個標準差，不計分', src: ['平均數以下1個標準差', '不計入總分'] },
];
/** One row per English paper, scored ones first (by share), then thresholds (stricter first). */
const ORDER: { id: string; c: string; common?: boolean; closed?: boolean }[] = [
  { id: 'tku', c: 'tku', common: true }, { id: 'nccu-psy', c: 'nccu', common: true }, { id: 'nccu-pcg', c: 'nccu' },
  { id: 'nptu', c: 'nptu' }, { id: 'nthu', c: 'nthu', closed: true }, { id: 'ncnu', c: 'ncnu' }, { id: 'scu', c: 'scu' },
  { id: 'ntu', c: 'ntu', common: true }, { id: 'ntnu', c: 'ntnu', common: true },
];
const idOf = (code: string, paper: string) => (code === 'nccu' ? (paper.startsWith(WITHIN) ? 'nccu-pcg' : 'nccu-psy') : code);

export interface EnglishRow {
  id: string; c: string; s: string; paper: string; common: boolean; closed: boolean;
  progs: { k: string; p: string }[];
  /** How English counts; groups is empty when every group of the row counts it the same way. */
  how: { groups: string[]; text: string }[];
  time: string;
  /** 政大輔諮 only: where English appears in each year's paper. */
  within: EnglishPaper[];
  pp?: Paper;
}
const group = (p: string) => p.replace(/^.*碩士(班|學位學程)/, '').replace(/^[(（](.*)[)）]$/, '$1') || p;
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;

export function englishRows(): EnglishRow[] {
  const data = loadData(), X = extrasOf() || {};
  const school = Object.fromEntries(data.schools.map(s => [s.code, s.s]));
  const out = new Map<string, EnglishRow>();
  for (const p of data.P) {
    const subs = (X[p.k]?.c || []).filter(c => c.cp.includes('筆試')).flatMap(c => c.sj.map(s => s.t)).filter(t => /英文/.test(t));
    if (!subs.length) continue;
    const id = idOf(p.c, subs[0]);
    const o = ORDER.find(x => x.id === id);
    if (!o) throw new Error(`english.ts: ${p.s} ${p.p} has a written English subject but no row`);
    const rule = RULES.find(r => r.c === p.c && r.p.test(p.pr));
    if (!rule) throw new Error(`english.ts: no rule for ${p.s} ${p.p}`);
    const ses = data.T.filter(t => t.id === p.id && /英文/.test(t.sj));
    const r = out.get(id) || {
      id, c: p.c, s: school[p.c], paper: (ses[0]?.sj || subs[0]).replace(/（門檻）$/, '').replace(/\s+/g, ''),
      common: !!o.common, closed: !!o.closed, progs: [], how: [], time: '', within: [], pp: papersOf()[p.c],
    };
    r.progs.push({ k: p.k, p: p.p });
    const h = r.how.find(x => x.text === rule.text);
    if (h) h.groups.push(group(p.p)); else r.how.push({ groups: [group(p.p)], text: rule.text });
    const times = [...new Set(ses.map(t => `${md(t.d)} ${t.a}–${t.b}`))];
    if (times.length) r.time = times.join('、');
    out.set(id, r);
  }
  const P = englishPapers();
  for (const r of out.values()) {
    if (r.how.length === 1) r.how[0].groups = [];
    if (r.id === 'nccu-pcg') r.within = P.filter(x => x.code === 'nccu' && x.paper === WITHIN);
  }
  return ORDER.map(o => out.get(o.id)).filter((r): r is EnglishRow => !!r);
}

const TYPES = ['字彙', '文法', '克漏字', '段落排序/句子填空', '閱讀測驗', '中譯英', '英譯中', '摘要', '作文', '其他'];
/** One type in one year: may gather several sections (台大英文(A) 115 has three vocabulary parts). */
export interface TypeCell { year: string; paper: string; seqs: string[]; items: number; text: string }
export interface TypeTable {
  paper: string;
  /** Which sitting this paper was: '116 學年度考這份', or the years it was sat; empty when the row has one table. */
  title: string;
  years: { year: string; url: string; zip: boolean; other: string; mode: string }[];
  lines: { type: string; cells: (TypeCell | null)[] }[];
  /** Every year has the same sections, items and points. */
  same: boolean;
}
const span = (ys: string[]) => (ys.length > 1 ? `${ys[0]}–${ys[ys.length - 1]}` : ys[0]);
function table(r: EnglishRow, P: EnglishPaper[], years: string[], paper: string, title: string): TypeTable {
  const ys = years.filter(y => P.some(x => x.year === y));
  const of = (y: string) => P.filter(x => x.year === y);
  const lines = TYPES.filter(t => P.some(x => x.section_type === t)).map(type => ({
    type,
    cells: ys.map(y => {
      const xs = of(y).filter(p => p.section_type === type);
      if (!xs.length) return null;
      const items = xs.reduce((n, x) => n + +x.items, 0);
      const pts = xs.every(x => x.points_total) ? xs.reduce((n, x) => n + +x.points_total, 0) : null;
      const unit = pct(of(y)) ? '%' : ' 分';
      return { year: y, paper: xs[0].paper, seqs: xs.map(x => x.seq), items, text: pts == null ? `${items} 題` : `${items} 題／${pts}${unit}` };
    }),
  }));
  const sig = (y: string) => of(y).map(x => `${x.section_type}/${x.items}/${x.points_total}`).join('|');
  return {
    paper, title,
    years: ys.map(y => {
      const x = of(y)[0];
      return { year: y, url: x.source_url, zip: /\.(zip|7z)$/i.test(x.source_url), other: x.paper.replace(/\s+/g, '') === r.paper ? '' : x.paper, mode: x.answer_mode };
    }),
    lines,
    same: ys.length > 1 && ys.every(y => sig(y) === sig(ys[0])),
  };
}
/**
 * Section types by year for one row: none when the papers are not public or English sits inside another paper.
 * When a year holds two English papers of the school (台大英文(A) and (B)), each paper gets its own table, the 116 one first.
 */
export function typeTables(r: EnglishRow, years = ['113', '114', '115']): TypeTable[] {
  if (r.closed || r.id === 'nccu-pcg') return [];
  const P = englishPapers().filter(x => idOf(x.code, x.paper) === r.id && years.includes(x.year));
  if (!P.length) return [];
  const split = years.some(y => new Set(P.filter(x => x.year === y).map(x => x.paper)).size > 1);
  if (!split) return [table(r, P, years, r.paper, '')];
  const papers = [...new Set(P.map(x => x.paper))].sort((a, b) => +(b.replace(/\s+/g, '') === r.paper) - +(a.replace(/\s+/g, '') === r.paper));
  return papers.map(pp => {
    const xs = P.filter(x => x.paper === pp);
    const sat = pp.replace(/\s+/g, '') === r.paper ? '116 學年度考這份' : `${span([...new Set(xs.map(x => x.year))].sort())} 學年度考這份`;
    return table({ ...r, paper: pp.replace(/\s+/g, '') }, xs, years, pp, sat);
  });
}

export interface EnglishOther { k: string; c: string; s: string; p: string; how: string }
/** Programs without a written English paper that still look at English: in the interview, the documents, or mixed-language questions. */
export function englishOther(): EnglishOther[] {
  const data = loadData(), X = extrasOf() || {};
  const out: EnglishOther[] = [];
  for (const p of data.P) {
    const cs = X[p.k]?.c || [];
    if (cs.some(c => c.cp.includes('筆試') && c.sj.some(s => /英文/.test(s.t)))) continue;
    const how: string[] = [];
    for (const c of cs) {
      if (c.cp.includes('口試') && /英文自我介紹/.test(c.n)) how.push('口試要用英文自我介紹');
      else if (c.cp.includes('口試') && /英文能力/.test(c.n)) how.push(`口試評英文能力${/英文能力\[0\.3\]/.test(c.n) ? '（佔口試 30%）' : ''}`);
      if (c.cp.includes('書面審查') && /英文能力/.test(c.n)) how.push('書審要繳英文能力證明');
      if (c.cp.includes('筆試') && /中英文混合/.test(c.n)) how.push('筆試題目中英文混合');
    }
    if (how.length) out.push({ k: p.k, c: p.c, s: p.s, p: p.p, how: how.join('，') });
  }
  return out;
}

/** Program keys with a written English subject (for the link from their pages). */
export const englishKeys = () => new Set(englishRows().flatMap(r => r.progs.map(p => p.k)));

// ---- Trends (specs/english-trends.md) ----
export interface WeightYear { year: string; paper: string; est: boolean; segs: { type: string; pct: number }[] }
export interface WeightChart { c: string; s: string; paper: string; title: string; closed: boolean; years: WeightYear[] }
/**
 * One chart per type table: each year's sections as shares of the paper. Printed points when the paper has them,
 * else item shares (every item equal), marked est. Shares are whole numbers that add up to 100.
 */
export function weightCharts(years = ['113', '114', '115']): WeightChart[] {
  const P = englishPapers();
  const out: WeightChart[] = [];
  for (const r of englishRows()) {
    if (r.id === 'nccu-pcg') continue;
    if (r.closed) { out.push({ c: r.c, s: r.s, paper: r.paper, title: '', closed: true, years: [] }); continue; }
    for (const t of typeTables(r, years)) {
      const ys = t.years.map(y => {
        const xs = P.filter(x => idOf(x.code, x.paper) === r.id && x.year === y.year && (t.title ? x.paper === t.paper : true));
        const est = xs.some(x => !x.points_total);
        const w = (x: EnglishPaper) => (est ? +x.items : +x.points_total);
        const total = xs.reduce((n, x) => n + w(x), 0);
        const raw = TYPES.map(type => ({ type, v: xs.filter(x => x.section_type === type).reduce((n, x) => n + w(x), 0) / total * 100 })).filter(x => x.v > 0);
        // Largest remainder, so the rounded shares still add up to 100.
        const segs = raw.map(x => ({ type: x.type, pct: Math.floor(x.v) }));
        let left = 100 - segs.reduce((n, x) => n + x.pct, 0);
        for (const i of raw.map((x, i) => [x.v - Math.floor(x.v), i]).sort((a, b) => b[0] - a[0]).map(x => x[1])) { if (left-- <= 0) break; segs[i].pct++; }
        return { year: y.year, paper: xs[0].paper, est, segs };
      });
      out.push({ c: r.c, s: r.s, paper: t.paper.replace(/\s+/g, ''), title: t.title, closed: false, years: ys });
    }
  }
  return out;
}

const TrendRow = z.object({ id: z.string().min(1), scope: z.string().min(1), claim: z.string().min(1), evidence: z.string(), checked: z.string() });
export type Trend = z.infer<typeof TrendRow>;
/** Claims that lack evidence or a check date, or name a paper english_papers.csv does not have. */
export function trendErrors(rows: Trend[], papers: EnglishPaper[]): string[] {
  const keys = new Set(papers.map(p => `${p.code}|${p.paper.replace(/\s+/g, '')}`));
  return rows.flatMap(r => [
    ...(!r.evidence ? [`${r.id}: no evidence`] : []),
    ...(!r.checked ? [`${r.id}: not checked`] : []),
    ...(r.scope !== 'all' && !keys.has(r.scope) ? [`${r.id}: no paper ${r.scope}`] : []),
  ]);
}
let tcache: { all: Trend[]; by: Record<string, Trend[]> } | null = null;
/** Verified trend claims (data/english_trends.csv): cross-school ones, and per paper keyed `${code}|${paper}`. */
export function trendsOf() {
  if (tcache) return tcache;
  const rows = existsSync(DATA_DIR + 'english_trends.csv') ? read('english_trends.csv').map((r, i) => {
    const v = TrendRow.safeParse(r);
    if (!v.success) throw new Error(`english_trends.csv row ${i + 2}: ${v.error.issues.map(x => `${x.path.join('.')} ${x.message}`).join(', ')}`);
    return v.data;
  }) : [];
  const bad = trendErrors(rows, englishPapers());
  if (bad.length) throw new Error(`english_trends.csv: ${bad.join('; ')}`);
  const by: Record<string, Trend[]> = {};
  for (const r of rows) if (r.scope !== 'all') (by[r.scope] ||= []).push(r);
  return (tcache = { all: rows.filter(r => r.scope === 'all'), by });
}
