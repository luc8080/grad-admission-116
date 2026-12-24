// Build-time data loader: reads ../data/*.csv, validates, and returns the site Data object.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import type { EnrolRule } from './offers';
import { type Fee, parseFee } from './fees';
import type { StepMode } from './modes';
import { type CStep, type Component, type Data, type Extras, type Field, type Letter, type TicketWindow, type Program, type Region, type Requirement, type Review, type SiteLock, type WStep, pd, tidy } from './model';

// Builds run from site/; the CSVs live in the repository's data/ folder.
export const DATA_DIR = resolve(process.env.DATA_DIR || resolve(process.cwd(), '../data')) + '/';
export const VERIFIED = '2026-12-04';
/** Schools added after the first full check: date of their own (single) independent check. Build-time only. */
export const VERIFIED_BY: Record<string, string> = { kmu: '2026-12-11', scu: '2026-12-24' };

const CITY: Record<string, string> = {
  ccu: '嘉義', cgu: '桃園', cycu: '桃園', fgu: '宜蘭', fju: '新北', mcu: '桃園', nccu: '台北', ncku: '台南',
  ncnu: '南投', ncu: '桃園', ncue: '彰化', ncyu: '嘉義', ndhu: '花蓮', nhu: '嘉義', nknu: '高雄', nptu: '屏東',
  ntcu: '台中', nthu: '新竹', ntnu: '台北', ntu: '台北', ntue: '台北', ntunhs: '台北', nutn: '台南', nycu: '新竹',
  tcu: '花蓮', tku: '新北', utaipei: '台北', ntpu: '新北', ntust: '台北', ust: '桃園', nchu: '台中', kmu: '高雄', scu: '台北',
};
const REGION: Record<string, Region> = {
  台北: '北', 新北: '北', 桃園: '北', 新竹: '北', 宜蘭: '北', 台中: '中', 彰化: '中', 南投: '中',
  嘉義: '南', 台南: '南', 高雄: '南', 屏東: '南', 花蓮: '東',
};
// School, estimate, and the month that estimate runs out (specs/home-phase.md HOME-07; '' = no estimate).
const UNPUBLISHED: [string, string, string][] = [
  ['文化', '預計 12 月下旬', '2026-12'], ['中山醫', '預計 12 月下旬', '2026-12'],
  ['亞洲', '預計 1 月初', '2027-01'], ['玄奘', '預計 2 月', '2027-02'],
];

/** RFC 4180 CSV → array of objects keyed by the header row. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some(c => c !== '')) rows.push(row);
      row = [];
    } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); if (row.some(c => c !== '')) rows.push(row); }
  const [head, ...body] = rows;
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
/** Columns kept byte-for-byte: join keys, links, source pointers and dates. Everything else is display text and gets tidied. */
const RAW = /^(code|program|school|key|.*url.*|source.*|evidence|date|start|end|checked|year|status|kind|host|scope|access|bg|equiv|in_service|event|region|measure|table)$/;
export const read = (name: string) => parseCsv(readFileSync(DATA_DIR + name, 'utf8'))
  .map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, RAW.test(k) ? v : tidy(v)])));

const DATEISH = /^(\d{4}-\d\d-\d\d(~\d{4}-\d\d-\d\d)?|無)$/;
const ProgramRow = z.object({
  code: z.string().regex(/^[a-z]+$/),
  school: z.string().min(1),
  program: z.string().min(1),
  quota: z.string().regex(/^(\d+|公費\d+)$/, 'quota'),
  written_exam: z.string().regex(DATEISH, 'written_exam'),
  written_results: z.string().regex(DATEISH, 'written_results'),
  interview: z.string().regex(DATEISH, 'interview'),
  final_results: z.string().regex(DATEISH, 'final_results'),
  note: z.string(),
});
const ScheduleRow = z.object({
  code: z.string(), event: z.string(),
  start: z.string().regex(/^(|\d{4}-\d\d-\d\d( \d\d:\d\d)?)$/),
  end: z.string().regex(/^(|\d{4}-\d\d-\d\d( \d\d:\d\d)?)$/),
  note: z.string(),
});
const TimetableRow = z.object({
  code: z.string(), school: z.string(), program: z.string(),
  date: z.string().regex(/^\d{4}-\d\d-\d\d$/),
  start: z.string().regex(/^(|\d\d:\d\d)$/), end: z.string().regex(/^(|\d\d:\d\d)$/),
  subject: z.string().min(1), source: z.string(),
});
const WDT = /^(|\d{4}-\d\d-\d\d( \d\d:\d\d)?)$/;
const TicketRow = z.object({
  code: z.string().regex(/^[a-z]+$/), scope: z.string().min(1),
  start: z.string().regex(/^\d{4}-\d\d-\d\d( \d\d:\d\d)?$/, 'start'), end: z.string().regex(/^(|\d{4}-\d\d-\d\d( \d\d:\d\d)?)$/, 'end'),
  end_text: z.string(), mailed: z.enum(['', '是', '否']), form: z.enum(['print', 'query']), note: z.string(), evidence: z.string().regex(/^text\/[a-z_]+\.txt:\d/, 'evidence'),
});
const ModeRow = z.object({
  code: z.string().regex(/^[a-z]+$/), program: z.string().min(1), step: z.enum(['review', 'enrol']),
  mode: z.enum(['online', 'online+', 'offline']), extra: z.string(), evidence: z.string().regex(/^text\/[a-z_]+\.txt:\d/, 'evidence'), note: z.string(),
});
const WaitRow = z.object({
  code: z.string().regex(/^[a-z]+$/), program: z.string().min(1), batch: z.string(),
  kind: z.enum(['register', 'none', 'last']), step: z.string().min(1),
  start: z.string().regex(WDT, 'start'), end: z.string().regex(WDT, 'end'),
  how: z.string(), note: z.string(), evidence: z.string().regex(/^text\/[a-z]+\.txt:\d/, 'evidence'),
});

const ComponentRow = z.object({
  code: z.string(), program: z.string(), component: z.string().min(1), subjects: z.string(),
  weight: z.string().regex(/^(\d+(\.\d+)?|)$/, 'weight'), role: z.string().min(1), note: z.string(), source: z.string(),
});
const RequirementRow = z.object({
  code: z.string(), program: z.string(), interview_eligibility: z.string(), documents: z.string(),
  recommendation_letters: z.string(), fee: z.string(), brochure_pages: z.string(), source: z.string(),
});
/** "英文(20%)；教育心理學(40%)" → [{t:'英文', w:'20%'}, …]; the weight is whatever sits in the last parentheses. */
export function splitSubjects(v: string) {
  return v.split('；').map(x => x.trim()).filter(Boolean).map(x => {
    const m = /^(.*)[（(]([^()（）]*(?:%|％|×[\d.]+|倍)[^()（）]*)[)）]$/.exec(x);
    return m ? { t: m[1].trim(), w: m[2].trim() } : { t: x, w: '' };
  });
}
let xcache: Extras | undefined | null = null;
/** Scoring components and requirements by program key; build-time only, kept out of island props. */
export function extrasOf(): Extras | undefined {
  if (xcache === null) xcache = loadExtras(new Map(loadData().P.map(p => [`${p.c}|${p.pr}`, p.k])));
  return xcache;
}
function loadExtras(pid: Map<string, string>): Extras | undefined {
  if (!existsSync(DATA_DIR + 'exam_components.csv')) return undefined;
  const X: Extras = {};
  read('exam_components.csv').forEach((r, i) => {
    const v = ComponentRow.safeParse(r);
    if (!v.success) throw new Error(`exam_components.csv row ${i + 2}: ${v.error.issues.map(x => x.message).join(', ')}`);
    const k = pid.get(`${r.code}|${r.program}`);
    if (!k) throw new Error(`exam_components.csv row ${i + 2}: program not in psych_programs.csv`);
    const c: Component = { cp: r.component, sj: splitSubjects(r.subjects), w: r.weight, role: r.role, n: r.note };
    (X[k] ||= { c: [] }).c.push(c);
  });
  if (existsSync(DATA_DIR + 'program_requirements.csv')) read('program_requirements.csv').forEach((r, i) => {
    const v = RequirementRow.safeParse(r);
    if (!v.success) throw new Error(`program_requirements.csv row ${i + 2}: ${v.error.issues.map(x => x.message).join(', ')}`);
    const k = pid.get(`${r.code}|${r.program}`);
    if (!k) throw new Error(`program_requirements.csv row ${i + 2}: program not in psych_programs.csv`);
    const req: Requirement = { el: r.interview_eligibility, docs: r.documents, rec: r.recommendation_letters, fee: r.fee, pages: r.brochure_pages };
    (X[k] ||= { c: [] }).r = req;
  });
  return X;
}

const LinkRow = z.object({
  code: z.string(), url: z.string().regex(/^https:\/\/[^/]+\.edu\.tw(\/|$)/, 'official .edu.tw https url'),
  kind: z.enum(['landing', 'pdf', 'office_index']), status: z.string(), checked: z.string(), evidence: z.string(),
});
export interface OfficialLink { url: string; kind: 'landing' | 'pdf' | 'office_index'; checked: string }
let lcache: Record<string, OfficialLink> | null = null;
/** Verified official brochure pages by school code (only status ok). */
export function linksOf(): Record<string, OfficialLink> {
  if (lcache) return lcache;
  lcache = {};
  if (!existsSync(DATA_DIR + 'school_links.csv')) return lcache;
  read('school_links.csv').forEach((r, i) => {
    const v = LinkRow.safeParse(r);
    if (!v.success) throw new Error(`school_links.csv row ${i + 2}: ${v.error.issues.map(x => x.message).join(', ')}`);
    if (v.data.status === 'ok' && v.data.url) lcache![v.data.code] = { url: v.data.url, kind: v.data.kind, checked: v.data.checked };
  });
  return lcache;
}

export function fieldOf(name: string): Field {
  const g = name.split('碩士班').pop() || name;
  for (const t of [g, name]) {
    if (t.includes('教育心理學組')) return '心理學';
    if (t.includes('臨床')) return '臨床';
    if (/諮商|輔導/.test(t)) return '諮商';
    if (/神經|腦與心智/.test(t)) return '認知神經';
  }
  return '心理學';
}
const cityOf = (code: string, program: string) => (code === 'nycu' && program.includes('神經') ? '台北' : CITY[code]);
export const keyOf = (code: string, program: string) => code + createHash('sha1').update(`${code}|${program}`).digest('hex').slice(0, 5);

let cache: Data | null = null;
export function loadData(): Data {
  if (cache) return cache;
  const schoolRows = read('schools.csv');
  const sch = Object.fromEntries(schoolRows.map(r => [r.code, r]));
  const progs = read('psych_programs.csv').map((r, i) => {
    const v = ProgramRow.safeParse(r);
    if (!v.success) throw new Error(`psych_programs.csv row ${i + 2}: ${v.error.issues.map(x => x.message).join(', ')}`);
    if (!sch[r.code]) throw new Error(`unknown school code ${r.code}`);
    return v.data;
  });
  // Written-exam sites per program (data/exam_sites.csv, from each brochure's 考區 rules); main campus when absent.
  const siteRows = existsSync(DATA_DIR + 'exam_sites.csv') ? read('exam_sites.csv') : [];
  const sites = new Map(siteRows.map((r, i) => {
    const cs = (r.sites || '').split('|').filter(Boolean);
    for (const c of cs) if (!REGION[c]) throw new Error(`exam_sites.csv row ${i + 2}: unknown site city ${c}`);
    const err = siteRowError(r);
    if (err) throw new Error(`exam_sites.csv row ${i + 2}: ${err}`);
    return [`${r.code}|${r.program}`, cs];
  }));
  const locks = new Map(siteRows.map(r => [`${r.code}|${r.program}`, (r.lock || '') as SiteLock]));
  const P: Program[] = progs.map((r, i) => {
    const city = cityOf(r.code, r.program);
    if (!city) throw new Error(`no city for ${r.code}`);
    if (siteRows.length && !sites.has(`${r.code}|${r.program}`)) throw new Error(`exam_sites.csv: no row for ${r.code} ${r.program}`);
    const ws = (sites.get(`${r.code}|${r.program}`) || []).map(c => ({ city: c, rg: REGION[c] }));
    return {
      id: i, k: keyOf(r.code, r.program), c: r.code, s: r.school, sf: sch[r.code].name_zh, p: tidy(r.program), pr: r.program, q: r.quota,
      we: r.written_exam, wr: r.written_results, iv: r.interview, fr: r.final_results, n: r.note,
      f: fieldOf(r.program), city, rg: REGION[city], ws, wl: locks.get(`${r.code}|${r.program}`) || '',
    };
  });
  if (new Set(P.map(p => p.k)).size !== P.length) throw new Error('duplicate program keys');
  const codes = new Set(P.map(p => p.c));
  const S = read('schedule.csv').map((r, i) => {
    const v = ScheduleRow.safeParse(r);
    if (!v.success) throw new Error(`schedule.csv row ${i + 2}: ${v.error.issues.map(x => x.message).join(', ')}`);
    return v.data;
  }).filter(r => codes.has(r.code));
  const D = S.filter(r => ['registration', 'payment', 'document_upload'].includes(r.event))
    .map(r => ({ c: r.code, s: sch[r.code].name_zh_short, ev: r.event as Data['D'][number]['ev'], st: r.start, en: r.end, n: r.note }));
  // Only dated rows: "遞補至開學日" style notes have no date to show.
  const M = S.filter(r => ['admission_ticket', 'exam_room_notice', 'score_review', 'enrollment'].includes(r.event) && (pd(r.start) || pd(r.end)))
    .map(r => ({ c: r.code, s: sch[r.code].name_zh_short, ev: r.event as Data['M'][number]['ev'], st: r.start, en: r.end, n: r.note }));
  const pid = new Map(P.map(p => [`${p.c}|${p.pr}`, p.id]));
  const T = read('exam_timetable.csv').map((r, i) => {
    const v = TimetableRow.safeParse(r);
    if (!v.success) throw new Error(`exam_timetable.csv row ${i + 2}: ${v.error.issues.map(x => x.message).join(', ')}`);
    const id = pid.get(`${r.code}|${r.program}`);
    if (id == null) throw new Error(`exam_timetable.csv row ${i + 2}: program not in psych_programs.csv`);
    return { id, d: r.date, a: r.start, b: r.end, sj: r.subject };
  });
  const schools = [...codes].map(code => ({ code, s: sch[code].name_zh_short, sf: sch[code].name_zh, en: sch[code].name_en, city: CITY[code] }));
  // Recommendation letters: only programs that ask for them, keyed like the programs.
  const L: Record<string, Letter> = {};
  if (existsSync(DATA_DIR + 'recommendation_letters.csv')) read('recommendation_letters.csv').forEach((r, i) => {
    if (r.required === '無' || !r.required) return;
    if (!pid.has(`${r.code}|${r.program}`)) throw new Error(`recommendation_letters.csv row ${i + 2}: program not in psych_programs.csv`);
    if (!r.evidence) throw new Error(`recommendation_letters.csv row ${i + 2}: no evidence`);
    if (r.required !== '必繳' && r.required !== '選繳') throw new Error(`recommendation_letters.csv row ${i + 2}: required must be 必繳/選繳/無`);
    L[keyOf(r.code, r.program)] = { n: r.letters, req: r.required, how: tidy(r.submit), due: r.deadline, who: r.applies_to || '全部考生' };
  });
  // Candidate steps: 全部 expands to every listed program of that school.
  const C: CStep[] = [];
  const DT = /^(|\d{4}-\d\d-\d\d( \d\d:\d\d)?)$/;
  if (existsSync(DATA_DIR + 'candidate_steps.csv')) read('candidate_steps.csv').forEach((r, i) => {
    const at = `candidate_steps.csv row ${i + 2}`;
    if (!r.evidence) throw new Error(`${at}: no evidence`);
    if (r.kind !== 'action' && r.kind !== 'check') throw new Error(`${at}: kind must be action/check`);
    if (!DT.test(r.start) || !DT.test(r.end) || !(r.start || r.end)) throw new Error(`${at}: bad dates`);
    const ps = r.program === '全部' ? P.filter(p => p.c === r.code) : P.filter(p => p.c === r.code && p.pr === r.program);
    if (!ps.length) throw new Error(`${at}: program not in psych_programs.csv`);
    for (const p of ps) C.push({ k: p.k, c: p.c, kind: r.kind, step: r.step, st: r.start, en: r.end, who: r.who || '全部考生' });
  });
  // Score review windows per program (stage 初試 or 最終); 全部 expands to every listed program of that school.
  const R: Review[] = [];
  if (existsSync(DATA_DIR + 'score_review.csv')) read('score_review.csv').forEach((r, i) => {
    const at = `score_review.csv row ${i + 2}`;
    if (!r.evidence) throw new Error(`${at}: no evidence`);
    if (r.stage !== '初試' && r.stage !== '最終') throw new Error(`${at}: stage must be 初試/最終`);
    if (!DT.test(r.start) || !DT.test(r.end) || !r.end) throw new Error(`${at}: bad dates`);
    const ps = r.program === '全部' ? P.filter(p => p.c === r.code) : P.filter(p => p.c === r.code && p.pr === r.program);
    if (!ps.length) throw new Error(`${at}: program not in psych_programs.csv`);
    for (const p of ps) R.push({ k: p.k, stage: r.stage, st: r.start, en: r.end, how: tidy((r.how || '').replace(/\s*\+\s*/g, '、')), fee: tidy(r.fee || '') });
  });
  // Waitlist steps: `program` is 全部 (k left empty) or one listed program; register rows need a cutoff.
  const W: WStep[] = [];
  if (existsSync(DATA_DIR + 'waitlist_steps.csv')) read('waitlist_steps.csv').forEach((r, i) => {
    const v = WaitRow.safeParse(r);
    if (!v.success) throw new Error(`waitlist_steps.csv row ${i + 2}: ${v.error.issues.map(x => `${x.path.join('.')} ${x.message}`).join(', ')}`);
    const w = v.data;
    if (!codes.has(w.code)) throw new Error(`waitlist_steps.csv row ${i + 2}: unknown school ${w.code}`);
    if (w.program !== '全部' && !pid.has(`${w.code}|${w.program}`)) throw new Error(`waitlist_steps.csv row ${i + 2}: program not in psych_programs.csv`);
    if (w.kind === 'register' && !w.end && w.start) throw new Error(`waitlist_steps.csv row ${i + 2}: register with a start needs an end`);
    if (w.kind === 'register' && !w.end && !w.note) throw new Error(`waitlist_steps.csv row ${i + 2}: an undated register row needs the brochure wording in note`);
    W.push({ c: w.code, k: w.program === '全部' ? '' : keyOf(w.code, w.program), batch: w.batch, kind: w.kind, step: w.step, st: w.start, en: w.end, how: w.how, n: w.note });
  });
  // Ticket windows: every schedule.csv ticket row must appear here with the same start and end (TICKET-10); a row with
  // a narrower scope (銘傳 全部系所 3/19) may stand alone.
  const TW: Record<string, TicketWindow[]> = {};
  if (existsSync(DATA_DIR + 'ticket_windows.csv')) {
    read('ticket_windows.csv').forEach((r, i) => {
      const v = TicketRow.safeParse(r);
      if (!v.success) throw new Error(`ticket_windows.csv row ${i + 2}: ${v.error.issues.map(x => `${x.path.join('.')} ${x.message}`).join(', ')}`);
      const t = v.data;
      if (!codes.has(t.code)) return;
      if (t.scope === '全部' && !S.some(s => s.code === t.code && s.event === 'admission_ticket' && s.start === t.start && s.end === t.end))
        throw new Error(`ticket_windows.csv row ${i + 2}: ${t.code} ${t.start}–${t.end} differs from schedule.csv`);
      (TW[t.code] ||= []).push({ scope: t.scope, st: t.start, en: t.end, et: t.end_text, mailed: t.mailed, form: t.form });
    });
    for (const s of S.filter(s => s.event === 'admission_ticket'))
      if (!TW[s.code]?.some(t => t.st === s.start && t.en === s.end)) throw new Error(`schedule.csv: ${s.code} ticket ${s.start}–${s.end} has no matching row in ticket_windows.csv`);
  }
  // How 複查 and 報到 are done (LINK-07): online+ must say what else is owed; a named program must be a listed one.
  const SM: StepMode[] = [];
  if (existsSync(DATA_DIR + 'step_modes.csv')) read('step_modes.csv').forEach((r, i) => {
    const v = ModeRow.safeParse(r);
    if (!v.success) throw new Error(`step_modes.csv row ${i + 2}: ${v.error.issues.map(x => `${x.path.join('.')} ${x.message}`).join(', ')}`);
    const m = v.data;
    if (!codes.has(m.code)) return;
    if (m.mode === 'online+' && !m.extra) throw new Error(`step_modes.csv row ${i + 2}: online+ needs extra`);
    if (m.program !== '全部' && !pid.has(`${m.code}|${m.program}`)) throw new Error(`step_modes.csv row ${i + 2}: program not in psych_programs.csv`);
    SM.push({ c: m.code, k: m.program === '全部' ? '' : keyOf(m.code, m.program), step: m.step, mode: m.mode, extra: tidy(m.extra) });
  });
  cache = { P, D, M, T, schools, verified: VERIFIED, unpub: UNPUBLISHED, L, C, R, W, TW, SM };
  return cache;
}

/** Small per-program reminders for the progress checklist (kept tiny: it ships to the browser). */
export function hintsOf(): Record<string, { docs?: boolean; rec?: string }> {
  const X = extrasOf() || {};
  const out: Record<string, { docs?: boolean; rec?: string }> = {};
  for (const [k, x] of Object.entries(X)) {
    if (!x.r) continue;
    const docs = !!x.r.docs && x.r.docs !== '無' && !/^同等學力報考者/.test(x.r.docs) && !/^在職生：/.test(x.r.docs);
    const rec = x.r.rec && x.r.rec !== '無' ? (/^[\d~～\-–]+\s*封/.exec(x.r.rec)?.[0].replace('~', '–') || '需要') : undefined;
    if (docs || rec) out[k] = { ...(docs && { docs }), ...(rec && { rec }) };
  }
  return out;
}

/** Enrolment, waitlist and withdrawal rules per school (data/enrollment_rules.csv), when the file exists. */
export function enrolRulesOf(): Record<string, EnrolRule[]> {
  if (!existsSync(DATA_DIR + 'enrollment_rules.csv')) return {};
  const out: Record<string, EnrolRule[]> = {};
  for (const r of read('enrollment_rules.csv')) {
    if (!r.evidence) throw new Error(`enrollment_rules.csv: ${r.code} ${r.item} has no evidence`);
    (out[r.code] ||= []).push({ stage: r.stage, item: r.item as EnrolRule['item'], value: tidy(r.value), date: r.date });
  }
  return out;
}

/** Official systems where a candidate does each step (data/action_links.csv), per school; only https links checked ok. */
export type ActionKind = 'registration' | 'ticket' | 'score' | 'enrol' | 'results';
export interface ActionLink { url: string; query?: boolean }
/** Portal pages (from which you must navigate further) are left out: the brochure landing link already covers them. */
export function actionLinksOf(): Record<string, Partial<Record<ActionKind, ActionLink>>> {
  if (!existsSync(DATA_DIR + 'action_links.csv')) return {};
  const out: Record<string, Partial<Record<ActionKind, ActionLink>>> = {};
  for (const r of read('action_links.csv')) {
    if (!r.evidence) throw new Error(`action_links.csv: ${r.code} ${r.action} has no evidence`);
    if (r.status !== 'ok') continue;
    if (!/^https:\/\/[^/]+\.(edu|gov)\.tw(\/|$|:)/.test(r.url)) throw new Error(`action_links.csv: ${r.code} ${r.action} is not an official https link`);
    if (!['registration', 'ticket', 'score', 'enrol', 'results'].includes(r.action)) throw new Error(`action_links.csv: unknown action ${r.action}`);
    if (r.kind !== 'system' && r.kind !== 'query') continue;
    (out[r.code] ||= {})[r.action as ActionKind] ||= { url: r.url, ...(r.kind === 'query' && { query: true }) };
  }
  return out;
}

/** Registration fees per program key, parsed from the verified fee text (program_requirements.csv). */
export function feesOf(): Record<string, Fee> {
  const out: Record<string, Fee> = {};
  for (const r of read('program_requirements.csv')) { const f = parseFee(r.fee); if (f) out[keyOf(r.code, r.program)] = f; }
  return out;
}

/**
 * One exam_sites.csv row's choose/lock pair (specs/exam-site.md): a 考區 the candidate picks (choose=yes) says when it
 * locks; an unclear brochure (choose=unclear) is lock=unclear; a single site has no lock. '' when fine.
 */
export function siteRowError(r: { choose?: string; lock?: string }): string {
  const ch = r.choose || '', lk = r.lock || '';
  if (!['', 'yes', 'no', 'unclear'].includes(ch)) return `unknown choose ${ch}`;
  if (ch === 'yes') return ['confirm', 'pay', 'submit', 'deadline'].includes(lk) ? '' : `choose=yes needs lock confirm|pay|submit|deadline, got "${lk}"`;
  if (ch === 'unclear') return lk === 'unclear' ? '' : 'choose=unclear needs lock=unclear';
  return lk ? `lock "${lk}" given without a choice of 考區` : '';
}
