// Waitlist (備取) steps from data/waitlist_steps.csv, each row with brochure line evidence (specs/waitlist-enrolment.md).
// A group's 備取 registration is the school's first `register` row, among rows for every group or naming this one, whose
// cutoff falls on or after the group's final results (the same matching as OFFER-01). Rows of the same batch as that one
// are further steps of the same registration. `none` says the brochure needs no registration; `last` is when the school
// stops filling places, shown as information only. A `register` row without a date (南大: 「依各學系規定期限」) is a
// registration the brochure requires but does not date: shown on /plan and the program page, never as a task or an event.
import { type Program, type WStep, deadlineEnd, span } from './model';

export interface WaitInfo {
  /** The registration steps this group's 備取 must complete, earliest cutoff first. */
  reg: WStep[];
  /** Registration the brochure requires without giving a date (when no dated row applies). */
  undated: WStep[];
  /** The school has dated registration rows, but none could be matched to this group's results date. */
  unmatched: boolean;
  /** The brochure says 備取 need not register (and no register row applies). */
  none: boolean;
  /** Last day the school fills places, when the brochure gives one (date or wording). */
  last?: WStep;
}

const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** The moment a row's step closes. */
export const waitEnd = (w: WStep) => (w.en ? deadlineEnd(w.en) : null);
const forProgram = (p: Program, w: WStep) => w.c === p.c && (!w.k || w.k === p.k);

export function waitFor(p: Program, W: WStep[] = []): WaitInfo {
  const mine = W.filter(w => forProgram(p, w));
  const fr = span(p.fr)?.[0];
  const cands = fr ? mine.filter(w => w.kind === 'register' && waitEnd(w) && day(waitEnd(w)!) >= day(fr)).sort((a, b) => +waitEnd(a)! - +waitEnd(b)!) : [];
  const first = cands[0];
  const reg = first ? cands.filter(w => w === first || w.batch === first.batch) : [];
  const lasts = mine.filter(w => w.kind === 'last');
  const last = lasts.find(w => first && w.batch === first.batch) ?? lasts.find(w => !w.batch) ?? lasts[0];
  const undated = reg.length ? [] : mine.filter(w => w.kind === 'register' && !w.en);
  const unmatched = !reg.length && mine.some(w => w.kind === 'register' && !!w.en);
  return { reg, undated, unmatched, none: !reg.length && !undated.length && !unmatched && mine.some(w => w.kind === 'none'), last };
}

/** Task id for the i-th registration step of a group (the first keeps the plain id). */
export const waitId = (k: string, i: number) => (i ? `${k}|wait|${i}` : `${k}|wait`);

/** Taiwan wall-clock "3/24 17:00" (no time when the brochure gives only a date). */
export function whenText(v: string) {
  const m = /\d{4}-(\d\d)-(\d\d)(?: (\d\d:\d\d))?/.exec(v);
  return m ? `${+m[1]}/${+m[2]}${m[3] ? ` ${m[3]}` : ''}` : '';
}

/** The /plan line under a group's enrolment cutoff: 「若備取：3/24 17:00 前登錄就讀意願」. */
export function waitLine(w: WaitInfo): string {
  if (w.reg.length) return `若備取：${w.reg.map(r => `${whenText(r.en)} 前${r.step}`).join('；')}`;
  if (w.unmatched) return '若備取：依放榜梯次辦理登記，期限見簡章';
  if (w.undated.length) return `若備取：${w.undated.map(r => r.step).join('；')}，簡章未載日期，期限看學系公告`;
  if (w.none) return '若備取：免登記，等學校通知';
  return '若備取：簡章未載備取登記步驟';
}
/**
 * Text for the last day of filling places: 「遞補作業至 8/31」. Most brochures give only 「開學日」; that wording is shown on
 * the program page (`wording`) and left off the short /plan line.
 */
export function lastText(w?: WStep, wording = false): string {
  if (!w) return '';
  return w.en ? `遞補作業至 ${whenText(w.en)}` : wording && w.n ? `遞補作業：${w.n}` : '';
}
