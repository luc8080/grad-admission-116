// Preparation progress: dated steps derived from the data, ticked off by the visitor (stored only in this browser).
import { useEffect, useState } from 'preact/hooks';
import { enrolmentsFor } from './offers';
import { waitFor, waitId } from './waitlist';
import { modeFor, modeHint } from './modes';
import type { Status } from './store';
import { type Data, type Program, type Review, accountNote, deadlineEnd, isAccountStep, isConditional, letterHint, letterTitle, msWhen, span, ticketEnd, ticketHint, ticketTitle, ticketWin, tm, ymd } from './model';
export { letterHint };

/** Per program, whether the brochure asks for documents / recommendation letters (from program_requirements.csv). */
export type ReqHints = Record<string, { docs?: boolean; rec?: string }>;

export interface Task {
  id: string;          // stable: school-level `${code}|${event}`, program-level `${key}|${step}`
  d: [Date, Date];
  title: string;       // what to do
  who: string;         // school short name
  sub: string;         // program name(s) or detail
  hint?: string;       // extra reminder, e.g. 需推薦信 2 封
  kind: 'deadline' | 'exam' | 'result';
  /** Sort key: the actual cutoff for deadlines (so same-day steps follow their times), otherwise the start date. */
  at: number;
}

const STEP: Record<string, { title: string; kind: Task['kind'] }> = {
  registration: { title: '完成網路報名', kind: 'deadline' },
  payment: { title: '繳交報名費', kind: 'deadline' },
  document_upload: { title: '上傳或寄送審查資料', kind: 'deadline' },
  admission_ticket: { title: '列印准考證', kind: 'result' },
  admission_ticket_cut: { title: '列印准考證', kind: 'deadline' },
  exam_room_notice: { title: '查看試場公告', kind: 'result' },
  we: { title: '筆試', kind: 'exam' },
  wr: { title: '查看初試放榜／口試名單', kind: 'result' },
  iv: { title: '口試', kind: 'exam' },
  fr: { title: '查看放榜結果', kind: 'result' },
  rec: { title: '推薦信截止', kind: 'deadline' },
  enrol: { title: '完成錄取報到', kind: 'deadline' },
  wait: { title: '', kind: 'deadline' },
  review: { title: '申請成績複查（若要複查）', kind: 'deadline' },
  action: { title: '', kind: 'deadline' },
  check: { title: '', kind: 'result' },
};

/**
 * Steps that stop mattering once a group's result is known: after 初試未通過 nothing past the first-stage results,
 * after 未錄取 or 已放棄 nothing past the final results. Returns the date after which this group's steps are dropped.
 */
export function cutAfter(p: Program, st?: Status): Date | null {
  if (st === 'out1') return span(p.wr)?.[1] ?? null;
  if (st === 'out' || st === 'declined') return span(p.fr)?.[1] ?? null;
  return null;
}

/** Whether a step for some candidates (入圍複試者, 備取生…) still applies to a group with this marked result. */
export function fitsStatus(who: string, st?: Status): boolean {
  if (st === 'out1') return !/複試|面試|口試|初試通過|通過初試|初試合格|達標|通過筆試|審查通過|備取|錄取/.test(who);
  if (st === 'out' || st === 'declined') return !/備取|錄取/.test(who);
  if (st === 'admit' || st === 'enrolled') return !/^(本校.*)?備取生$|之備取生$/.test(who);
  if (st === 'wait') return !/正取/.test(who);
  return true;
}

export function tasksOf(data: Data, ps: Program[], hints: ReqHints = {}, status: Record<string, Status> = {}): Task[] {
  const out: Task[] = [];
  const push = (id: string, v: string, step: string, who: string, sub: string, hint?: string, title = STEP[step].title) => {
    const s = span(v); if (!s) return;
    const kind = STEP[step].kind;
    const at = kind === 'deadline' ? +(deadlineEnd(v.split('~').pop()!) ?? s[1]) : +s[0];
    out.push({ id, d: s, title, who, sub, hint, kind, at });
  };
  for (const c of [...new Set(ps.map(p => p.c))]) {
    const mine = ps.filter(p => p.c === c);
    // Letters with their own deadline get their own step below; the old hint stays only for programs without one.
    const recs = mine.filter(p => !data.L?.[p.k]?.due).map(p => hints[p.k]?.rec).filter(Boolean);
    const docs = mine.some(p => hints[p.k]?.docs);
    const seenEv: Record<string, number> = {};
    for (const d of data.D.filter(d => d.c === c)) {
      // A second cutoff of the same kind (清大's two uploads) gets its own id; the first keeps the old one so saved ticks stay.
      const nth = seenEv[d.ev] = (seenEv[d.ev] ?? -1) + 1;
      const time = tm(d.en) ? `截止 ${tm(d.en)}` : '';
      const extra = d.ev === 'document_upload' || (d.ev === 'registration' && !data.D.some(x => x.c === c && x.ev === 'document_upload'))
        ? [docs && '依簡章準備應繳資料', recs.length && `推薦信：${[...new Set(recs)].join('／')}`].filter(Boolean).join('；') : '';
      // Registration, fees and documents are owed per group (政大 asks each 系所 to be registered and paid separately), so
      // the tick belongs to the group: adding or removing another group of the school never moves it. Ticks saved under the
      // old school-level id are moved once by migrateDone.
      const step = nth ? `${d.ev}|${nth}` : d.ev;
      for (const p of mine) push(`${p.k}|${step}`, d.en, d.ev, d.s, [time, p.p].filter(Boolean).join('，'),
        [isAccountStep(d) && '要先取得繳費帳號，才能繳費、完成報名', accountNote(d), extra, mine.length > 1 && `同校報 ${mine.length} 組，是否每組分別辦理以簡章為準`].filter(Boolean).join('；') || undefined,
        isAccountStep(d) ? '取得繳費帳號' : undefined);
    }
    // Before the exam: tickets and room notices (score review and enrolment only matter to some, so they stay off the checklist).
    // A ticket stays up until the day before the first exam of these groups (臺大 opens 1/13, exam 1/30), or until a cutoff the
    // school states before that, so the step and its link do not vanish the day printing opens (specs/ticket-window.md).
    data.M.filter(m => m.c === c && (m.ev === 'admission_ticket' || m.ev === 'exam_room_notice')).forEach((m, i) => {
      const id = `${c}|${m.ev}|${i}`;
      if (m.ev !== 'admission_ticket') return push(id, msWhen(m), m.ev, m.s, m.n);
      const t = ticketEnd(m, mine), st = m.st || m.en;
      const w = ticketWin(data.TW, m);
      if (t.stated) return push(id, `${st}~${m.en}`, 'admission_ticket_cut', m.s, [tm(m.en) && `截止 ${tm(m.en)}`, m.n].filter(Boolean).join('，'), ticketHint(t, w) || undefined, ticketTitle(w));
      const lastDay = ymd(t.last), open = st.slice(0, 10);
      push(id, lastDay > open ? `${st}~${lastDay}` : st, 'admission_ticket', m.s, m.n, ticketHint(t, w) || undefined, ticketTitle(w));
    });
  }
  for (const p of ps) {
    const l = data.L?.[p.k];
    if (l?.due) push(`${p.k}|rec`, l.due, 'rec', p.s, [tm(l.due) && `截止 ${tm(l.due)}`, p.p].filter(Boolean).join('，'), letterHint(l), letterTitle(l));
    for (const step of ['we', 'wr', 'iv', 'fr'] as const) push(`${p.k}|${step}`, p[step], step, p.s, p.p);
    // Steps the brochure asks of the candidate between the big dates (複試費, 資格審查結果, 面試時間公告…).
    // A step repeated on several dates (高師: six 備取遞補 announcements) is one tick at its first date, listing the rest.
    const cs = data.C?.filter(x => x.k === p.k && !isConditional(x) && fitsStatus(x.who, status[p.k])) || [];
    for (const step of [...new Set(cs.map(x => x.step))]) {
      const xs = cs.filter(x => x.step === step), x = xs[0];
      const v = x.kind === 'action' ? (x.en || x.st) : (x.st || x.en);
      const more = xs.length > 1 ? `共 ${xs.length} 次：${xs.map(y => (y.st || y.en).slice(5, 10).replace('-', '/').replace(/^0/, '').replace('/0', '/')).join('、')}` : '';
      push(`${p.k}|cs|${step}`, v, x.kind, p.s, [x.kind === 'action' && tm(x.en) && `截止 ${tm(x.en)}`, x.kind === 'check' && tm(x.st) && `${tm(x.st)} 起`, p.p].filter(Boolean).join('，'),
        [x.who !== '全部考生' && `適用：${x.who}`, more].filter(Boolean).join('；') || undefined, step);
    }
  }
  for (const p of ps) {
    const st = status[p.k];
    // Admitted (or waiting for a place): the enrolment steps that apply to this group's results date.
    // 備取 has its own steps (遞補 announcements, 意願書…) in the candidate steps and the school's rules, not the 正取 cutoff.
    if (st === 'admit' || st === 'enrolled') {
      enrolmentsFor(p, data.M).forEach((m, i) => push(i ? `${p.k}|enrol|${i}` : `${p.k}|enrol`, m.en ? `${m.st && m.st !== m.en ? `${m.st}~` : ''}${m.en}` : m.st, 'enrol', p.s,
        [tm(m.en || m.st) && `截止 ${tm(m.en || m.st)}`, p.p].filter(Boolean).join('，'),
        [m.n, !i && modeHint(modeFor(p, 'enrol', data.SM))].filter(Boolean).join('；') || undefined, i ? '完成後續報到步驟' : undefined));
    }
    // 備取: the registration the brochure requires to stay on the waitlist (中原 登錄就讀意願 by 3/24 17:00), only when marked.
    if (st === 'wait') waitFor(p, data.W).reg.forEach((w, i) => push(waitId(p.k, i), w.st ? `${w.st}~${w.en}` : w.en, 'wait', p.s,
      [tm(w.en) && `截止 ${tm(w.en)}`, p.p].filter(Boolean).join('，'), ['適用：備取生', w.how].filter(Boolean).join('；'), w.step));
    // Score review, in case they want to check: the window for the stage they did not get through (or are waiting on), and any
    // window that closes before that stage is announced (屏大 sends scores 2/22, review by 2/23, results 2/26), since nobody
    // can mark a result in time for it. Not once the visitor has marked that stage passed.
    const before = (r: Review) => { const ann = span(r.stage === '初試' ? p.wr : p.fr)?.[0]; const e = deadlineEnd(r.en); return !!ann && !!e && e < ann; };
    const passed = (stage: string) => st === 'admit' || st === 'enrolled' || st === 'declined' || (stage === '初試' && st === 'pass1');
    const want = (r: Review) => !passed(r.stage) && ((r.stage === '初試' && st === 'out1') || (r.stage === '最終' && (st === 'out' || st === 'wait')) || (before(r) && !(r.stage === '最終' && st === 'out1')));
    for (const stage of ['初試', '最終'] as const) data.R?.filter(r => r.k === p.k && r.stage === stage && want(r)).forEach((r, i) => push(`${p.k}|review|${stage}${i ? `|${i}` : ''}`,
      r.st && r.en ? `${r.st}~${r.en}` : r.en || r.st, 'review', p.s, [tm(r.en) && `截止 ${tm(r.en)}`, p.p].filter(Boolean).join('，'), [r.how, r.fee, modeHint(modeFor(p, 'review', data.SM))].filter(Boolean).join('；') || undefined));
  }
  const cut = Object.fromEntries(ps.map(p => [p.k, cutAfter(p, status[p.k])]).filter(([, d]) => d)) as Record<string, Date>;
  const kept = out.filter(t => { const c = cut[t.id.split('|')[0]]; return !c || t.d[0] <= c || /\|review\b/.test(t.id); });
  return kept.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

/** Last moment a task still applies: the actual cutoff for deadlines, otherwise the end of its last day. */
export const endsAt = (t: Task) => t.kind === 'deadline' ? t.at : +new Date(t.d[1].getFullYear(), t.d[1].getMonth(), t.d[1].getDate(), 23, 59, 59);
/** The first task not yet finished whose time has not passed at `now` (to the minute for timed deadlines). */
export const nextOf = (tasks: Task[], now: Date, isDone: (t: Task) => boolean) => tasks.find(t => !isDone(t) && endsAt(t) >= +now);

/** "12:00" for a deadline with a stated time, else ''. */
export const dueTime = (t: Task) => { if (t.kind !== 'deadline') return ''; const d = new Date(t.at); return d.getHours() === 23 && d.getMinutes() === 59 ? '' : `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

const KEY = 'ga116.done';
const EVT = 'ga116:done';
export function readDone(): Set<string> {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return new Set(Array.isArray(v) ? v.filter(x => typeof x === 'string') : []); } catch { return new Set(); }
}
export function toggleDone(id: string) {
  const s = readDone();
  s.has(id) ? s.delete(id) : s.add(id);
  try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent(EVT));
}
/**
 * Ticks saved before school deadlines became per-group (`ntu|registration`) move to the group they were made for, but only
 * when the list holds exactly one group of that school, so one old tick is never copied onto several groups.
 */
export function migrateDone(ps: Program[]) {
  const s = readDone(); let changed = false;
  for (const id of [...s]) {
    const m = /^([a-z]+)\|(registration|payment|document_upload)(\|\d+)?$/.exec(id);
    if (!m) continue;
    const mine = ps.filter(p => p.c === m[1]);
    if (mine.length !== 1) continue;
    s.delete(id); s.add(`${mine[0].k}|${m[2]}${m[3] || ''}`); changed = true;
  }
  if (!changed) return;
  try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch { return; }
  window.dispatchEvent(new CustomEvent(EVT));
}
/** Add ticks brought from another device (never removes ticks made here). */
export function mergeDone(ids: string[]): boolean {
  const s = readDone(); ids.forEach(id => s.add(id));
  let ok = true;
  try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch { ok = false; }
  window.dispatchEvent(new CustomEvent(EVT));
  return ok;
}
export function useDone() {
  const [done, setDone] = useState<Set<string>>(new Set());
  useEffect(() => {
    const r = () => setDone(readDone());
    r(); window.addEventListener(EVT, r); window.addEventListener('storage', r);
    return () => { window.removeEventListener(EVT, r); window.removeEventListener('storage', r); };
  }, []);
  return done;
}
