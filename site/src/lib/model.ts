// Shared types and pure helpers. Runs at build time (Astro) and in the browser (islands).

export type Field = '諮商' | '臨床' | '心理學' | '認知神經';
export type Region = '北' | '中' | '南' | '東';

export interface Program {
  id: number;       // row index in this build
  k: string;        // stable key: school code + 5 hex of sha1(code|program)
  c: string;        // school code
  s: string;        // school short name
  sf: string;       // school full name
  p: string;        // program name, tidied for display
  pr: string;       // program name exactly as in the CSVs: the join key with every other data file
  q: string;        // quota (一般生考試入學)
  we: string;       // written exam: ISO date, ISO~ISO, or 無
  wr: string;       // first-stage results / interview list
  iv: string;       // interview
  fr: string;       // final results
  n: string;        // note
  f: Field;
  city: string;
  rg: Region;
  /** Written-exam sites, main campus first; more than one when the school has several 考區. */
  ws: Site[];
  /** When a chosen 考區 locks (specs/exam-site.md); 'unclear' when the brochure lists 考區 but not how one is chosen. */
  wl?: SiteLock;
}
export interface Site { city: string; rg: Region }
export type SiteLock = 'confirm' | 'pay' | 'submit' | 'deadline' | 'unclear' | '';
const LOCK: Record<string, string> = { confirm: '確認報名資料後', pay: '確認並繳費後', submit: '完成報名後', deadline: '報名截止後' };
/** Where a program's written exam is, in words: one city, the 考區 picked at registration, or two 考區 the brochure doesn't say how to pick. */
export const siteText = (p: Program) => siteBase(p) + (p.ws?.length > 1 && p.wl !== 'unclear' ? '（報名時選定）' : '');
/** siteText without its bracket, for the program page where siteNote follows. */
export const siteBase = (p: Program) => (p.ws?.length > 1
  ? `${p.ws.map(w => w.city).join('、')}${p.wl === 'unclear' ? '兩個考區' : '考區擇一'}`
  : p.ws?.[0]?.city || p.city);
/** The bracket after siteBase on a program page: when the 考區 locks (or that the brochure doesn't say), and 口試 only if there is one. */
export const siteNote = (p: Program) => {
  if (!(p.ws?.length > 1)) return '';
  const iv = span(p.iv) ? '；口試仍在本校' : '';
  if (p.wl === 'unclear') return `（簡章未寫明怎麼選，請洽招生組${iv}）`;
  return LOCK[p.wl || ''] ? `（${LOCK[p.wl!]}不能更改${iv}）` : iv ? `（${iv.slice(1)}）` : '';
};
export interface Deadline { c: string; s: string; ev: 'registration' | 'payment' | 'document_upload'; st: string; en: string; n: string }
/** School-wide dates after registration: printing the admission ticket, the exam-room notice, score review, enrolment. */
export type MilestoneEv = 'admission_ticket' | 'exam_room_notice' | 'score_review' | 'enrollment';
export interface Milestone { c: string; s: string; ev: MilestoneEv; st: string; en: string; n: string }
export const MSN: Record<MilestoneEv, string> = { admission_ticket: '列印准考證', exam_room_notice: '試場公告', score_review: '成績複查', enrollment: '錄取報到' };
/** When a milestone matters: tickets and notices from the day they appear, review and enrolment by their last day. */
export const msWhen = (m: Milestone) => (m.ev === 'score_review' || m.ev === 'enrollment' ? m.en || m.st : m.st || m.en);
export interface Session { id: number; d: string; a: string; b: string; sj: string }
export interface School { code: string; s: string; sf: string; en: string; city: string }
export interface Component { cp: string; sj: { t: string; w: string }[]; w: string; role: string; n: string }
export interface Requirement { el: string; docs: string; rec: string; fee: string; pages: string }
export type Extras = Record<string, { c: Component[]; r?: Requirement }>;
/** Recommendation letters a program asks for (data/recommendation_letters.csv, each with brochure line evidence). */
export interface Letter { n: string; req: '必繳' | '選繳'; how: string; due: string; who: string }
/**
 * Whether a letter cutoff is the candidate's own step (成大: 考生登錄推薦人 by 12/7; the recommenders then have until 12/8)
 * rather than the recommenders' submission deadline.
 */
export const letterIsMine = (l: { how: string }) => /考生[^；]*登錄推薦人/.test(l.how);
export const letterTitle = (l: { how: string }) => (letterIsMine(l) ? '登錄推薦人截止' : '推薦信截止');
/** "2 封（必繳），推薦人於系統線上填寫；筆試通過者" — what the checklist and calendar say about a program's letters. */
export const letterHint = (l: { n: string; req: string; how: string; who: string }) =>
  `${l.n ? `${l.n} 封` : '推薦信'}（${l.req}），${l.how}${l.who && l.who !== '全部考生' ? `；${l.who}` : ''}`;

/** A dated step the candidate does or checks (data/candidate_steps.csv): 複試費, 資格審查結果, 面試時間公告…, per program key. */
export interface CStep { k: string; c: string; kind: 'action' | 'check'; step: string; st: string; en: string; who: string }
/**
 * Steps only for candidates with a particular status (低收入戶, 應考服務, 同等學力, 境外學歷, 甄試退費…): shown on the program
 * page, kept out of everyone's checklist and calendar.
 */
export const isConditional = (x: Pick<CStep, 'who'>) => /低收|中低|特殊境遇|應考服務|同等學力|境外|優待|減免|甄試未獲錄取|需調整/.test(x.who);
/** A score-review window that applies to one program: 初試 (before the interview) or 最終 (after final results). */
export interface Review { k: string; stage: '初試' | '最終'; st: string; en: string; how: string; fee: string }
/**
 * A waitlist (備取) step from data/waitlist_steps.csv: `register` must be done by the cutoff, `none` says the brochure needs
 * no registration, `last` is when the school stops filling places. `k` is empty for rows that apply to every group.
 */
export interface WStep { c: string; k: string; batch: string; kind: 'register' | 'none' | 'last'; step: string; st: string; en: string; how: string; n: string }
export interface Data {
  P: Program[];
  D: Deadline[];
  M: Milestone[];
  T: Session[];
  schools: School[];
  verified: string;
  unpub: [string, string, string][]; // school, estimate, month the estimate runs out (yyyy-mm, '' for none)
  /** Letters by program key; only programs that ask for them. */
  L?: Record<string, Letter>;
  /** Candidate steps per program (only programs with any). */
  C?: CStep[];
  /** Score-review windows per program (data/score_review.csv, verified against each brochure). */
  R?: Review[];
  /** Waitlist steps (data/waitlist_steps.csv, verified against each brochure). */
  W?: WStep[];
  /** Admission-ticket windows by school (data/ticket_windows.csv, verified against each brochure): wording and mailing. */
  TW?: Record<string, TicketWindow[]>;
  /** How 成績複查 and 錄取報到 are done (data/step_modes.csv): online, online plus another step, or offline. */
  SM?: import('./modes').StepMode[];
}
/** One school's admission-ticket window as the brochure words it; st/en equal the schedule.csv row (checked at build). */
export interface TicketWindow { scope: string; st: string; en: string; et: string; mailed: '' | '是' | '否'; form: 'print' | 'query' }
/** The verified window behind a schedule.csv ticket row (same school, start and end). */
export const ticketWin = (tw: Data['TW'], m: Pick<Milestone, 'c' | 'st' | 'en'>) => tw?.[m.c]?.find(x => x.st === m.st && x.en === m.en);
/** Schools with no ticket to print, only a number to look up (輔大 取消應考證, 淡江, 北教大): specs/ticket-query.md. */
export const isQuery = (w?: Pick<TicketWindow, 'form'>) => w?.form === 'query';
export const ticketTitle = (w?: Pick<TicketWindow, 'form'>) => (isQuery(w) ? '查詢應考號碼' : '列印准考證');
export const QUERY_HINT = '簡章未要求列印准考證，記下號碼與試場，帶身分證件正本應試';

export const WK = '日一二三四五六';
export const EVN: Record<Deadline['ev'], string> = { registration: '網路報名截止', payment: '繳費截止', document_upload: '資料上傳／寄件截止' };
/** 政大's "payment" row is the cutoff to get a payment account (12:00), hours before the form closes (15:00): say so. */
export const isAccountStep = (d: Pick<Deadline, 'ev' | 'n'>) => d.ev === 'payment' && /^(網路報名)?(取得|索取)繳費帳號/.test(d.n);
/** A payment row that also states an earlier cutoff for getting the account (中正 取號至16:00, 長庚 帳號申請至15:00). */
export const accountNote = (d: Pick<Deadline, 'ev' | 'n'>) => (d.ev === 'payment' && !isAccountStep(d) && /帳號|取號/.test(d.n) ? d.n : '');
export const dLabel = (d: Pick<Deadline, 'ev' | 'n'>) => (isAccountStep(d) ? '取得繳費帳號截止' : EVN[d.ev]);
export const FIELDS: Field[] = ['諮商', '臨床', '心理學', '認知神經'];
export const REGIONS: Region[] = ['北', '中', '南', '東'];

// ---- typography ----
const CJK = '[\\u3400-\\u9fff\\uff01-\\uff5e]';
/**
 * Brochure text comes with mixed half- and full-width punctuation. Show it one way:
 * parentheses around Chinese become full-width, ASCII ; : , after Chinese become full-width, no spaces hug full-width brackets.
 */
export const tidy = (s: string) => s
  .replace(/\(([^()]*[\u3400-\u9fff][^()]*)\)/g, '（$1）')
  .replace(new RegExp(`(${CJK})[;]`, 'g'), '$1；')
  .replace(new RegExp(`(${CJK}),(?!\\d)`, 'g'), '$1，')
  .replace(new RegExp(`(${CJK}):(?!\\d)`, 'g'), '$1：')
  .replace(/\s+（/g, '（').replace(/）\s+/g, '）');

// ---- search ----
/** 台／臺 are the same character to a searcher; spacing and case should not matter either. */
export const norm = (s: string) => s.replace(/臺/g, '台').replace(/\s+/g, '').toLowerCase();
/** Everyday names that are not substrings of the official short or full name. */
const ALIAS: Record<string, string> = {
  ntu: '台灣大學', ntnu: '台師大', nycu: '陽明交大', ncnu: '暨大', ncyu: '嘉大', ncue: '彰化師大', nknu: '高師大 高雄師大',
  ntue: '北教大 國北教 北教', utaipei: '北市大 北市', ntcu: '台中教大', nutn: '台南大', nptu: '屏大', fju: '輔仁',
  cycu: '中原大', tcu: '慈大', ntunhs: '北護大 護理',
};
const hay: Record<number, string> = {};
/** Whether a program matches every space-separated word of the query. */
export function matches(p: Program, q: string) {
  const words = q.split(/\s+/).map(norm).filter(Boolean);
  if (!words.length) return true;
  const h = hay[p.id] ??= norm(`${p.s}${p.sf}${p.p}${p.city}${ALIAS[p.c] || ''}${p.c}`);
  return words.every(w => h.includes(w));
}
/**
 * The current moment as Taiwan wall-clock time in this browser's Date fields. Every date on the site is built from
 * brochure wall-clock values in local time, so comparing against this keeps cutoffs right for visitors abroad. The
 * fields come from Intl (Asia/Taipei) rather than a fixed offset, so a visitor whose own zone has summer time is not an
 * hour off around the switch. For visitors in Taiwan it is just `new Date()`.
 */
let tpe: Intl.DateTimeFormat | null | undefined;
export const taipeiNow = (base = new Date()) => {
  if (tpe === undefined) try { tpe = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Taipei', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { tpe = null; }
  if (!tpe) return new Date(base.getTime() + (base.getTimezoneOffset() + 480) * 60000);
  const o: Record<string, number> = {};
  for (const x of tpe.formatToParts(base)) o[x.type] = +x.value;
  return new Date(o.year, o.month - 1, o.day, o.hour % 24, o.minute, o.second, base.getMilliseconds());
};
export const SEASON_START = new Date(2026, 10, 1);
export const SEASON_END = new Date(2027, 3, 30);

/** Local-date parse of the first YYYY-MM-DD in s. */
export const pd = (s?: string | null): Date | null => {
  const m = /(\d{4})-(\d\d)-(\d\d)/.exec(s || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};
/** [first, last] date in a value like "2027-03-11~2027-03-22", or null. */
export const span = (v?: string | null): [Date, Date] | null => {
  const ds = (v || '').match(/\d{4}-\d\d-\d\d/g);
  return ds ? [pd(ds[0])!, pd(ds[ds.length - 1])!] : null;
};
export const md = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
export const wk = (d: Date) => `（${WK[d.getDay()]}）`;
export const fd = (d: Date) => `${md(d)}${wk(d)}`;
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 864e5);
export const hm = (s?: string) => { const m = /(\d\d):(\d\d)/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; };
export const tm = (s?: string) => (/(\d\d:\d\d)/.exec(s || '') || [])[1] || '';
export const fspan = (v: string) => {
  const s = span(v);
  if (!s) return v || '未載明';
  return +s[0] === +s[1] ? md(s[0]) : `${md(s[0])}–${md(s[1])}`;
};
/** Position (0–100) of a date on the Nov–Apr season axis. */
export const seasonPos = (d: Date) => {
  const n = daysBetween(SEASON_START, SEASON_END) + 1;
  return Math.max(0, Math.min(100, daysBetween(SEASON_START, d) / n * 100));
};
export const seasonDays = () => daysBetween(SEASON_START, SEASON_END) + 1;

export const registrationOf = (data: Data) => {
  const reg: Record<string, Deadline> = {};
  for (const d of data.D) if (d.ev === 'registration') reg[d.c] = d;
  return reg;
};
export const sessionsOf = (data: Data) => {
  const out: Record<number, Session[]> = {};
  for (const t of data.T) (out[t.id] ||= []).push(t);
  return out;
};
export const programPath = (p: Program) => `/p/${p.k}`;
export const schoolPath = (code: string) => `/s/${code}`;

// ---------- exam blocks and clashes ----------
export interface Block { id: number; c?: string; d: string; a: number; b: number; sj: string; ta?: string; tb?: string; u?: boolean }

/** Written-exam blocks for one program; a day with no published timetable becomes one 08:00–18:00 "unknown" block. */
export function blocks(p: Program, sessions: Session[] = []): Block[] {
  const s = span(p.we);
  if (!s) return [];
  const timed = sessions.filter(t => hm(t.a) != null);
  // A rough range from a brochure without a timetable (市北 08:30–12:00「時間表未載於簡章」) is still unknown.
  if (timed.length) return timed.map(t => ({ id: p.id, c: p.c, d: t.d, a: hm(t.a)!, b: hm(t.b)!, sj: t.sj, ta: t.a, tb: t.b, ...(/未載|未公告/.test(t.sj) ? { u: true } : {}) }));
  const out: Block[] = [];
  for (let d = new Date(s[0]); d <= s[1]; d.setDate(d.getDate() + 1)) out.push({ id: p.id, c: p.c, d: ymd(d), a: 480, b: 1080, u: true, sj: '時段未公告' });
  return out;
}
export const overlaps = (x: Block, y: Block) => x.id !== y.id && x.d === y.d && x.a < y.b && y.a < x.b && !(samePaper(x, y) && SHARED_OK[x.c!]);
/**
 * Schools whose brochure says one sitting counts for several groups. 佛光: the three groups may be applied for together and
 * are filled by 志願序 after one exam (text/fgu.txt:532–536), so its common 心理學 paper is one sitting, not a clash.
 */
export const SHARED_OK: Record<string, string> = { fgu: 'text/fgu.txt:532–536' };
/**
 * Two groups of one school with the same subject at the same time. This is still a clash: brochures such as 台大's
 * (僅採計有到場入座應考系所組之科目成績) score a subject only for the group whose room the candidate sat in, so the same subject cannot count
 * for both groups unless that school's brochure explicitly says so. A placeholder subject never matches.
 */
const paperName = (s: string) => s.replace(/\s+/g, '');
export const samePaper = (x: Block, y: Block) => !!x.c && x.c === y.c && !x.u && !y.u && x.d === y.d && x.a === y.a && x.b === y.b
  && paperName(x.sj) === paperName(y.sj) && !/未載|未公告/.test(x.sj);

export interface Clash { d: string; ids: [number, number]; unknown: boolean; segs: string[]; /** Some overlap is the same subject of one school at the same time. */ same: boolean; /** Some overlap is two different subjects. */ diff: boolean }
/** Every pair of different programs whose written-exam blocks overlap on the same day. */
export function clashes(ps: Program[], sess: Record<number, Session[]>): Clash[] {
  const bl = ps.flatMap(p => blocks(p, sess[p.id]));
  const out: Record<string, Clash> = {};
  for (let i = 0; i < bl.length; i++) for (let j = i + 1; j < bl.length; j++) {
    const x = bl[i], y = bl[j];
    if (!overlaps(x, y)) continue;
    const ids: [number, number] = [Math.min(x.id, y.id), Math.max(x.id, y.id)];
    const k = `${x.d}|${ids.join('|')}`;
    const c = (out[k] ||= { d: x.d, ids, unknown: false, segs: [], same: false, diff: false });
    c.unknown ||= !!(x.u || y.u);
    if (!x.u && !y.u) { if (samePaper(x, y)) c.same = true; else c.diff = true; }
    if (!x.u && !y.u) { const [p, q] = x.id === ids[0] ? [x, y] : [y, x]; c.segs.push(`${p.ta}–${p.tb} ${p.sj} × ${q.ta}–${q.tb} ${q.sj}`); }
  }
  return Object.values(out).sort((a, b) => a.d.localeCompare(b.d));
}

/** Same metro area: Taipei and New Taipei count as one place to get to. */
const area = (city: string) => (city === '新北' ? '台北' : city);
const sitesOf = (p: Program): Site[] => (p.ws?.length ? p.ws : [{ city: p.city, rg: p.rg }]);
export interface Trip {
  d: string; d2?: string; ids: [number, number]; kind: 'same' | 'next'; gap?: number;
  /** The default sites (main campus) of the two programs, in exam order. */
  cities: [string, string];
  /** When picking another 考區 removes the trip: which school, which site. */
  fix?: { id: number; city: string }[];
}
/**
 * Exams that do not clash but need travel: the same day in two different cities (both timetables published, no overlap),
 * or consecutive days in different regions. Sites come from each brochure's 考區; when another 考區 would avoid the trip,
 * `fix` says which. The admission ticket names the actual exam room.
 */
export function trips(ps: Program[], sess: Record<number, Session[]>): Trip[] {
  const out: Trip[] = [];
  const next = (d: string) => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + 1); return ymd(t); };
  const days = (b: Block[]) => [...new Set(b.map(k => k.d))].sort();
  const items = ps.map(p => ({ p, bl: blocks(p, sess[p.id]), ss: sitesOf(p) })).sort((a, b) => a.p.id - b.p.id);
  // The cheapest change that makes `ok` true: keep both main sites if possible, else move one school, else both.
  const fixFor = (x: typeof items[0], y: typeof items[0], ok: (a: Site, b: Site) => boolean) => {
    const [a0, b0] = [x.ss[0], y.ss[0]];
    if (ok(a0, b0)) return null;
    for (const a of x.ss.slice(1)) if (ok(a, b0)) return [{ id: x.p.id, city: a.city }];
    for (const b of y.ss.slice(1)) if (ok(a0, b)) return [{ id: y.p.id, city: b.city }];
    for (const a of x.ss.slice(1)) for (const b of y.ss.slice(1)) if (ok(a, b)) return [{ id: x.p.id, city: a.city }, { id: y.p.id, city: b.city }];
    return undefined; // no choice helps
  };
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const x = items[i], y = items[j];
    if (x.p.c === y.p.c) continue; // same school: one exam site plan
    const ids: [number, number] = [x.p.id, y.p.id];
    const sameArea = fixFor(x, y, (a, b) => area(a.city) === area(b.city));
    if (sameArea !== null) for (const d of days(x.bl).filter(d => days(y.bl).includes(d))) {
      const a = x.bl.filter(k => k.d === d), b = y.bl.filter(k => k.d === d);
      if (a.some(k => k.u) || b.some(k => k.u) || a.some(k => b.some(m => overlaps(k, m)))) continue; // a clash, shown as such
      const xFirst = Math.max(...a.map(k => k.b)) <= Math.min(...b.map(k => k.a));
      const [first, second] = xFirst ? [a, b] : [b, a];
      out.push({ d, ids, kind: 'same', gap: Math.min(...second.map(k => k.a)) - Math.max(...first.map(k => k.b)),
        cities: xFirst ? [x.ss[0].city, y.ss[0].city] : [y.ss[0].city, x.ss[0].city], fix: sameArea });
    }
    const sameRegion = fixFor(x, y, (a, b) => a.rg === b.rg);
    if (sameRegion === null) continue;
    for (const [u, v] of [[x, y], [y, x]] as const) for (const d of days(u.bl)) if (days(v.bl).includes(next(d)) && !days(v.bl).includes(d))
      out.push({ d, d2: next(d), ids, kind: 'next', cities: [u.ss[0].city, v.ss[0].city], fix: sameRegion });
  }
  return out.sort((a, b) => a.d.localeCompare(b.d));
}

/**
 * Where the season stands, for the home page's lead: registration while a fair number of programs still take applications,
 * then exams while any written exam is ahead, then results.
 */
export type Phase = 'reg' | 'exam' | 'result';
export function phaseOf(data: Data, now: Date): { phase: Phase; open: number; openNow: number; soon: number; examsAhead: number; firstExam?: Date; released: number } {
  const reg = registrationOf(data);
  const st = data.P.map(p => regState(reg[p.c], now));
  const open = st.filter(s => s === 'open' || s === 'soon').length, openNow = st.filter(s => s === 'open').length;
  const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const ahead = data.P.map(p => span(p.we)).filter((s): s is [Date, Date] => !!s && s[1] >= day0);
  const firstExam = ahead.map(s => (s[0] >= day0 ? s[0] : day0)).sort((a, b) => +a - +b)[0];
  // Like registration, exams lead only while 10 or more groups still sit them: a few late schools do not hold the page (HOME-03).
  const phase: Phase = open >= 10 ? 'reg' : ahead.length >= 10 ? 'exam' : 'result';
  const released = data.P.filter(p => { const s = span(p.fr); return !!s && s[0] <= day0; }).length;
  return { phase, open, openNow, soon: open - openNow, examsAhead: ahead.length, firstExam, released };
}

/** A pending school's note: its estimate, or 仍未公告 once the estimated month is over in Taiwan (HOME-07). */
export const unpubNote = ([, note, until]: [string, string, string], now: Date) => until && ymd(now).slice(0, 7) > until ? '仍未公告' : note;

/**
 * Where this list stands (specs/plan-phase.md): registration while any of its groups still takes applications,
 * then exams while any written exam or interview is ahead, then results. Pass the groups still in play.
 */
export function listPhase(data: Data, ps: Program[], now: Date): Phase {
  const reg = registrationOf(data);
  if (ps.some(p => { const s = regState(reg[p.c], now); return s === 'open' || s === 'soon'; })) return 'reg';
  const day0 = startOfDay(now);
  return ps.some(p => [p.we, p.iv].some(v => { const s = span(v); return !!s && s[1] >= day0; })) ? 'exam' : 'result';
}

export type FoldKey = 'cost' | 'clash' | 'travel' | 'exams' | 'ivclash' | 'review';
/**
 * The /plan sections whose whole time is behind (specs/plan-phase.md). Days are yyyy-mm-dd; today itself is not past.
 * examDays: every written exam day of the list; ivDays: the dates of its interview clashes; reviewEnds: each review window's end.
 */
export function foldedOf(data: Data, ps: Program[], now: Date, x: { examDays: string[]; ivDays: string[]; reviewEnds: string[] }): Set<FoldKey> {
  const today = ymd(now), f = new Set<FoldKey>();
  const reg = registrationOf(data);
  if (ps.length && ps.every(p => { const s = regState(reg[p.c], now); return s === 'closed' || s === 'none'; })) f.add('cost');
  if (!x.examDays.some(d => d >= today)) { f.add('clash'); f.add('travel'); f.add('exams'); }
  if (x.ivDays.length && x.ivDays.every(d => d < today)) f.add('ivclash');
  if (x.reviewEnds.length && x.reviewEnds.every(en => { const e = deadlineEnd(en); return !!e && e < now; })) f.add('review');
  return f;
}

/** End of a deadline: the stated time if there is one (local time), otherwise the end of that day. */
/** When a window opens: its stated time, else the start of that day. */
export const windowStart = (st: string) => { const d = pd(st); if (!d) return null; const t = hm(st); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, t ?? 0); };
export type RegState = 'soon' | 'open' | 'closed' | 'none';
/** Registration now: not open yet (銘傳 opens 1/6), open, or closed, to the minute in Taiwan time. */
export const regState = (r: Pick<Deadline, 'st' | 'en'> | undefined, now: Date): RegState => {
  const e = r && deadlineEnd(r.en); if (!e) return 'none';
  if (+e < +now) return 'closed';
  const s = windowStart(r!.st);
  return s && +s > +now ? 'soon' : 'open';
};
export const deadlineEnd = (en: string) => {
  const d = pd(en); if (!d) return null;
  const t = hm(en);
  return t == null ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59) : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, t);
};
/**
 * The last moment an admission ticket still needs printing (specs/ticket-window.md): a stated end that falls before the
 * first exam of these programs (TICKET-03), else the end of the day before the first written exam, else before the first
 * interview, else the end of the day it opens (TICKET-06). `stated` says the school set the cutoff.
 */
export function ticketEnd(m: Pick<Milestone, 'st' | 'en'>, ps: Pick<Program, 'we' | 'iv'>[]): { last: Date; stated: boolean; exam: Date | null } {
  const first = (f: 'we' | 'iv') => ps.map(p => span(p[f])?.[0]).filter((d): d is Date => !!d).sort((a, b) => +a - +b)[0] ?? null;
  const exam = first('we') ?? first('iv');
  const e = m.en ? deadlineEnd(m.en) : null;
  if (e && (!exam || +e < +exam)) return { last: e, stated: true, exam };
  if (exam) return { last: new Date(+exam - 1000), stated: false, exam };
  const d = pd(m.st) ?? pd(m.en)!;
  return { last: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59), stated: false, exam };
}
/** What the checklist and calendar say about when to print (TICKET wording). */
export const ticketHint = (t: { stated: boolean; exam: Date | null }, w?: Pick<TicketWindow, 'en' | 'et' | 'form'>) => {
  const q = isQuery(w), v = q ? '查好' : '印好';
  const when = t.stated || !t.exam ? '' : /考試當天/.test(w?.et || '') ? `可查詢至考試當天，仍請考前${v}` : w?.en || w?.et || q ? `考試前${v}` : '考試前印好（簡章未寫列印截止）';
  return [when, q && QUERY_HINT].filter(Boolean).join('；');
};
/** The calendar description of a ticket event: the schedule note, then when to print (TICKET-09). */
export const ticketDesc = (m: Pick<Milestone, 'st' | 'en' | 'n'>, ps: Pick<Program, 'we' | 'iv'>[], tws?: TicketWindow[]) => {
  const t = ticketEnd(m, ps), w = tws?.find(x => x.st === m.st && x.en === m.en);
  if (isQuery(w)) return [m.n, ticketHint(t, w)].filter(Boolean).join('\n');
  return [m.n, t.stated ? `列印截止：${m.en}` : ticketHint(t, w)].filter(Boolean).join('\n');
};
/** Deadlines not yet passed at `now` (compared to the minute when a time is given), optionally limited to some schools. */
export type UpKind = 'deadline' | 'ticket' | 'exam' | 'result' | 'after';
export interface Upcoming { c: string; s: string; day: Date; until: Date; time: string; label: string; note: string; kind: UpKind }
const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
/** A written-exam room notice matters only if one of these groups sits a written exam; a 複試 one is for interviews (TICKET-11). */
export const roomFor = (m: { ev: string; n?: string }, ps: Program[]) =>
  m.ev !== 'exam_room_notice' || /複試/.test(m.n || '') || ps.some(p => span(p.we));

/**
 * Everything still ahead at `now`, school by school: registration steps, admission tickets and exam-room notices,
 * written exams and results (for the given programs only), then score review and enrolment.
 * The order follows the season by itself, so the home page needs no notion of "phase".
 */
export function upcomingEvents(data: Data, now: Date, keys?: Set<string>): Upcoming[] {
  const ps = keys ? data.P.filter(p => keys.has(p.k)) : data.P;
  const codes = new Set(ps.map(p => p.c));
  const out: Upcoming[] = [];
  for (const d of data.D) { const day = pd(d.en); if (day && codes.has(d.c)) out.push({ c: d.c, s: d.s, day, until: deadlineEnd(d.en)!, time: tm(d.en), label: dLabel(d), note: d.n, kind: 'deadline' }); }
  for (const m of data.M) {
    const w = msWhen(m), day = pd(w); if (!day || !codes.has(m.c) || !roomFor(m, ps.filter(p => p.c === m.c))) continue;
    const cut = m.ev === 'score_review' || m.ev === 'enrollment';
    const until = cut ? deadlineEnd(w)! : m.ev === 'admission_ticket' ? ticketEnd(m, ps.filter(p => p.c === m.c)).last : endOfDay(day);
    out.push({ c: m.c, s: m.s, day, until, time: tm(w), label: (m.ev === 'admission_ticket' ? ticketTitle(ticketWin(data.TW, m)) : MSN[m.ev]) + (cut ? '截止' : ''), note: m.n, kind: cut ? 'after' : 'ticket' });
  }
  const seen = new Set<string>();
  for (const p of ps) for (const [v, label, kind] of [[p.we, '筆試', 'exam'], [p.wr, '初試放榜', 'result'], [p.fr, '放榜', 'result']] as const) {
    const sp = span(v); if (!sp) continue;
    const id = `${p.c}|${label}|${ymd(sp[0])}`; if (seen.has(id)) continue; seen.add(id);
    const n = ps.filter(q => q.c === p.c && span(q[label === '筆試' ? 'we' : label === '放榜' ? 'fr' : 'wr'])?.[0].getTime() === sp[0].getTime()).length;
    out.push({ c: p.c, s: p.s, day: sp[0], until: endOfDay(label === '筆試' ? sp[1] : sp[0]), time: '', label, note: n > 1 ? `${n} 組` : p.p, kind });
  }
  return out.filter(e => e.until >= now).sort((x, y) => +x.day - +y.day || +x.until - +y.until || x.c.localeCompare(y.c));
}

export function upcomingDeadlines(data: Data, now: Date, codes?: Set<string>) {
  return data.D
    .map(d => ({ ...d, e: pd(d.en) }))
    .filter((d): d is Deadline & { e: Date } => !!d.e && deadlineEnd(d.en)! >= now && (!codes || codes.has(d.c)))
    .sort((x, y) => +x.e - +y.e || x.en.localeCompare(y.en));
}

/** A program as the visitor will sit it: with a chosen 考區, that site only (no other site left to suggest). */
export const withSite = (p: Program, city?: string): Program => {
  const w = city && p.ws?.length > 1 ? p.ws.find(s => s.city === city) : undefined;
  return w ? { ...p, ws: [w] } : p;
};

// ---------- interview clashes ----------
/**
 * Interviews rarely have published times, so clashes are graded by place rather than by the hour.
 * kind: iv = two interviews the same day; exam = an interview on the day of another school's written exam;
 * range = an interview given as a date range (the department picks the day) that covers another date.
 * far: the two are in different cities (likely impossible to attend both); otherwise one city (possible if slots allow).
 * Interviews are assumed at the program's main campus.
 */
export interface IvClash { d: string; ids: [number, number]; kind: 'iv' | 'exam' | 'range'; far: boolean; cities: [string, string] }
export function ivClashes(ps: Program[]): IvClash[] {
  const days = (v: string) => { const s = span(v); if (!s) return []; const o: string[] = []; for (let d = new Date(s[0]); d <= s[1]; d.setDate(d.getDate() + 1)) o.push(ymd(d)); return o; };
  const out: IvClash[] = [];
  const seen = new Set<string>();
  const add = (c: Omit<IvClash, 'far'>) => {
    const k = `${c.d}|${c.ids.join('|')}|${c.kind}`;
    if (!seen.has(k)) { seen.add(k); out.push({ ...c, far: area(c.cities[0]) !== area(c.cities[1]) }); }
  };
  for (const a of ps) for (const b of ps) {
    if (a.id === b.id) continue;
    const ia = days(a.iv), ib = days(b.iv), wb = days(b.we);
    if (!ia.length) continue;
    const ranged = ia.length > 1;
    if (a.id < b.id && ib.length) {
      const both = ia.filter(d => ib.includes(d));
      if (both.length && (ranged || ib.length > 1)) add({ d: both[0], ids: [a.id, b.id], kind: 'range', cities: [a.city, b.city] });
      else for (const d of both) add({ d, ids: [a.id, b.id], kind: 'iv', cities: [a.city, b.city] });
    }
    // Same school too: 屏大 holds one group's interview and another group's written exam on 2/1, with interview times
    // announced only 3 days before. The school may stagger them, but nothing in the brochure promises it.
    for (const d of wb.filter(d => ia.includes(d)))
      add({ d, ids: [a.id, b.id], kind: ranged ? 'range' : 'exam', cities: [a.city, b.ws?.[0]?.city || b.city] });
  }
  const rank = (c: IvClash) => (c.kind === 'range' ? 2 : c.far ? 0 : 1);
  return out.sort((x, y) => x.d.localeCompare(y.d) || rank(x) - rank(y));
}
