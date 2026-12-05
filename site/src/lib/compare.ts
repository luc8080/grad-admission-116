// One flat row per program for the side-by-side comparison page. Build-time only; the page ships these rows as island props.
import { extrasOf, loadData } from './load';
import { fd, fspan, pd, registrationOf, span, tm } from './model';
import { eligibilityOf, groupOf } from './eligibility';
import { statsOf } from './stats';
import { papersOf } from './papers';

export interface CompareRow {
  k: string; c: string; s: string; p: string; f: string; city: string; q: string;
  reg: string; we: string; wr: string; iv: string; fr: string;
  subjects: string; weights: string; bg: string; bgNote: string; apps: string; papers: string;
}

const PAPERS: Record<string, string> = { ok: '有官方考古題連結', not_public: '學校表示試題不公開', not_found: '未找到官方考古題入口', unverified: '尚未確認' };

export function compareRows(): CompareRow[] {
  const data = loadData(), reg = registrationOf(data), X = extrasOf() || {}, E = eligibilityOf(), S = statsOf(), PP = papersOf();
  const val = (v: string) => (span(v) ? fspan(v) : v ? v : '—');
  return data.P.map(p => {
    const r = reg[p.c], e = r && pd(r.en);
    const comps = X[p.k]?.c || [];
    const scored = comps.filter(c => c.w && c.role !== '門檻');
    const written = comps.filter(c => c.cp.includes('筆試')).flatMap(c => c.sj.map(j => j.t + (c.role === '門檻' ? '（門檻）' : '')));
    const el = E[p.k];
    const st = (S[p.k] || []).find(x => x.applicants);
    const ratio = st && !st.whole && !st.passed && st.admitted && +st.admitted > 0 ? `，約 ${Math.round(+st.applicants / +st.admitted)} 人取 1 人` : '';
    return {
      k: p.k, c: p.c, s: p.s, p: p.p, f: p.f, city: p.city, q: p.q || '未載明',
      reg: e ? `${fd(e)}${tm(r!.en)}` : '—',
      we: span(p.we) ? fspan(p.we) : '免筆試', wr: val(p.wr), iv: val(p.iv), fr: val(p.fr),
      subjects: written.join('、') || (span(p.we) ? '依簡章' : '—'),
      weights: scored.map(c => `${c.cp} ${c.w}`).join('，') || '依簡章',
      bg: el ? groupOf(el.bg) : '—', bgNote: el ? el.threshold_note || el.remedial_note : '',
      apps: st ? `${st.year} 學年度 ${(+st.applicants).toLocaleString('zh-TW')} 人${st.passed ? '通過資審' : '報名'}${st.whole ? '（全所合計，未分組）' : ''}${st.admitted ? `、錄取 ${st.admitted} 人${ratio}` : ''}` : '學校未公布',
      papers: PAPERS[PP[p.c]?.status || ''] || '尚未確認',
    };
  });
}
