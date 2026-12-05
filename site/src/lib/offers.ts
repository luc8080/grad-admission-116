// After results: which enrolment cutoff applies to each program in the list, and where one school wants an answer
// before another has announced. All from brochure dates; the visitor is assumed to be admitted everywhere.
import type { Status } from './store';
import { type Data, type Milestone, type Program, deadlineEnd, span } from './model';

/** One line of a school's enrolment rules (data/enrollment_rules.csv, each with brochure line evidence). */
export interface EnrolRule { stage: string; item: 'confirm' | 'waitlist' | 'withdraw' | 'no_confirm' | 'multi' | 'documents'; value: string; date: string }
export const RULE_LABEL: Record<EnrolRule['item'], string> = { confirm: '報到方式', waitlist: '備取遞補', withdraw: '放棄錄取', no_confirm: '逾期未報到', multi: '重複錄取', documents: '報到應繳' };

export interface OfferRow { p: Program; fr: Date | null; by?: Milestone; byEnd?: Date; /** Required steps after `by` (驗證, 第二階段入學報到…). */ later: Milestone[] }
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

/**
 * Every enrolment step a program's admitted candidate must take: the first cutoff (as above), then later steps of the
 * same school that apply to everyone rather than to another batch: 驗證／新生報到／入學報到／通訊報到 rows, and a row that
 * opens together with the first one (中原: 意願登錄 and 線上報到 both from 3/12). Batch rows (梯次、榜示、階段放榜、類系所、
 * named departments) are alternatives for other programs, not extra steps.
 */
const BATCH = /梯次|榜示|階段放榜|一階段學系|二階段學系|類系所|研究所|心理學組|輔導與諮商學系|依各系所/;
const FOLLOW = /驗證|入學報到|新生|通訊報到/;
/** Rows that name the departments they are for (true: applies, false: not for this program, undefined: general rule). */
const SCOPED: Record<string, (p: Program, m: Milestone, first: Milestone) => boolean | undefined> = {
  // 彰師: 4/28–5/5 現場或通訊報到 for most departments; 輔導與諮商學系 and its 婚家班 report on 5/7 instead.
  // 中正: 第一、二次榜示 register by 3/22 then verify 4/8–4/9; 第三次榜示 register by 4/23 then verify 4/29.
  ccu: (_p, m, first) => /現場驗證報到/.test(m.n) && !/意願登記/.test(m.n) ? (m.st.startsWith('2027-04-08') ? first.en.startsWith('2027-03-22') : m.st.startsWith('2027-04-29') ? first.en.startsWith('2027-04-23') : undefined) : undefined,
  ncue: (p, m) => m.en.startsWith('2027-05-07') ? p.p.includes('輔導與諮商學系') : m.en.startsWith('2027-05-05') ? !p.p.includes('輔導與諮商學系') : undefined,
};
export function enrolmentsFor(p: Program, ms: Milestone[]): Milestone[] {
  const first = enrolmentFor(p, ms);
  if (!first) return [];
  const end = day(endOf(first)!);
  const later = ms.filter(m => m !== first && m.c === p.c && m.ev === 'enrollment' && endOf(m) && day(endOf(m)!) >= end
    && (SCOPED[p.c]?.(p, m, first) ?? ((FOLLOW.test(m.n) && !BATCH.test(m.n)) || (!!m.st && m.st === first.st))))
    .sort((a, b) => +endOf(a)! - +endOf(b)!);
  return [first, ...later];
}

/** Out of the running: nothing to decide for this group any more. */
const gone = (s?: Status) => s === 'out1' || s === 'out' || s === 'declined';
/** 備取 does not face the 正取 cutoff the squeeze is about (its own steps are in the school's rules). */
const asked = (s?: Status) => !gone(s) && s !== 'wait';
/** Results not known yet (as marked by the visitor), so this group can still be "waiting" when another school wants an answer. */
const pending = (s?: Status) => !s || s === 'pass1';

/**
 * With results marked, a squeeze only counts groups still in play: the school asking for an answer must be one the visitor
 * has not ruled out, and the ones it would be decided before must still be unannounced.
 */
export function offersOf(data: Pick<Data, 'M'>, ps: Program[], status: Record<string, Status> = {}): { rows: OfferRow[]; squeezes: Squeeze[] } {
  const rows: OfferRow[] = ps.map(p => { const [by, ...later] = enrolmentsFor(p, data.M); return { p, fr: span(p.fr)?.[0] ?? null, by, byEnd: by ? endOf(by)! : undefined, later }; })
    .sort((a, b) => (a.byEnd ? +a.byEnd : 9e15) - (b.byEnd ? +b.byEnd : 9e15) || (a.fr ? +a.fr : 9e15) - (b.fr ? +b.fr : 9e15));
  const out: Record<string, Squeeze> = {};
  for (const r of rows) {
    if (!r.by || !r.byEnd || !asked(status[r.p.k])) continue;
    const waiting = rows.filter(o => o.p.c !== r.p.c && o.fr && day(o.fr) > day(r.byEnd!) && pending(status[o.p.k])).map(o => ({ p: o.p, fr: o.fr! }));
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
