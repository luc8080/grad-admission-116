// After results: which enrolment cutoff applies to each program in the list, and where one school wants an answer
// before another has announced. All from brochure dates; the visitor is assumed to be admitted everywhere.
import { type Data, type Milestone, type Program, deadlineEnd, span } from './model';

/** One line of a school's enrolment rules (data/enrollment_rules.csv, each with brochure line evidence). */
export interface EnrolRule { stage: string; item: 'confirm' | 'waitlist' | 'withdraw' | 'no_confirm' | 'multi' | 'documents'; value: string; date: string }
export const RULE_LABEL: Record<EnrolRule['item'], string> = { confirm: '報到方式', waitlist: '備取遞補', withdraw: '放棄錄取', no_confirm: '逾期未報到', multi: '重複錄取', documents: '報到應繳' };

export interface OfferRow { p: Program; fr: Date | null; by?: Milestone; byEnd?: Date }
export interface Squeeze { c: string; s: string; byEnd: Date; by: Milestone; mine: Program[]; waiting: { p: Program; fr: Date }[] }

const endOf = (m: Milestone) => deadlineEnd(m.en || m.st);
const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * A program's enrolment step is the school's first enrolment cutoff on or after its final results
 * (清大: 初試正取 3/18 is for programs announced by then, 複試正取 4/15 for those announced 4/2).
 */
export function enrolmentFor(p: Program, ms: Milestone[]): Milestone | undefined {
  const fr = span(p.fr)?.[0];
  if (!fr) return undefined;
  return ms.filter(m => m.c === p.c && m.ev === 'enrollment' && endOf(m) && day(endOf(m)!) >= day(fr))
    .sort((a, b) => +endOf(a)! - +endOf(b)!)[0];
}

export function offersOf(data: Pick<Data, 'M'>, ps: Program[]): { rows: OfferRow[]; squeezes: Squeeze[] } {
  const rows: OfferRow[] = ps.map(p => { const by = enrolmentFor(p, data.M); return { p, fr: span(p.fr)?.[0] ?? null, by, byEnd: by ? endOf(by)! : undefined }; })
    .sort((a, b) => (a.byEnd ? +a.byEnd : 9e15) - (b.byEnd ? +b.byEnd : 9e15) || (a.fr ? +a.fr : 9e15) - (b.fr ? +b.fr : 9e15));
  const out: Record<string, Squeeze> = {};
  for (const r of rows) {
    if (!r.by || !r.byEnd) continue;
    const waiting = rows.filter(o => o.p.c !== r.p.c && o.fr && day(o.fr) > day(r.byEnd!)).map(o => ({ p: o.p, fr: o.fr! }));
    if (!waiting.length) continue;
    const k = `${r.p.c}|${+r.byEnd}`;
    const sq = (out[k] ||= { c: r.p.c, s: r.p.s, byEnd: r.byEnd, by: r.by, mine: [], waiting: [] });
    sq.mine.push(r.p);
    for (const w of waiting) if (!sq.waiting.some(x => x.p.k === w.p.k)) sq.waiting.push(w);
  }
  const squeezes = Object.values(out).sort((a, b) => +a.byEnd - +b.byEnd);
  squeezes.forEach(s => s.waiting.sort((a, b) => +a.fr - +b.fr));
  return { rows, squeezes };
}
