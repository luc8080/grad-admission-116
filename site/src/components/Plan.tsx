import ShareBar from './ShareBar';
import SeasonChart from './SeasonChart';
import { Fragment } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { useCards, useNow, useSelection, useSites, useStatus, useToday } from '../lib/hooks';
import { type Card, type Status, STATUS_LABEL, listId, mergeSites, mergeStatus, readSelection, readSubscribed, onSubscribed, restore, snapshot, writeCard, writeSelection, writeSite, writeStatus, writeSubscribed } from '../lib/store';
import { type Move, decodeMove, encodeMove } from '../lib/move';
import { type EnrolRule, RULE_LABEL, offersOf } from '../lib/offers';
import type { Fee } from '../lib/fees';
import type { ActionKind, ActionLink } from '../lib/load';
import { costOf } from '../lib/cost';
import type { Region } from '../lib/model';
import { buildIcs } from '../lib/ics';
import { SAVE_FAIL, notify, toggleWithToast } from '../lib/toast';
import { lastText, waitFor, waitLine } from '../lib/waitlist';
import { type ModeStep, stepLink } from '../lib/modes';
import { type Data, type FoldKey, type Program, type Session, SEASON_END, SEASON_START, WK, blocks, clashes, daysBetween, deadlineEnd, foldedOf, listPhase, regState, registrationOf, md, overlaps, ivClashes, sessionsOf, siteText, trips, withSite, ymd, span, fspan } from '../lib/model';
import { type ReqHints, type Task, dueTime, endsAt, mergeDone, migrateDone, nextOf, tasksOf, toggleDone, useDone } from '../lib/progress';

const KEYRE = /^[a-z]+[0-9a-f]{5}$/;
function sharedKeys(valid: Set<string>): { keys: string[]; sample: boolean } | null {
  if (typeof location === 'undefined') return null;
  // Shared lists travel in the fragment (#l=…), which browsers never send to the server; ?l= links from before still open.
  const u = new URLSearchParams(location.search);
  const h = location.hash;
  const q = u.get('l') || (h.startsWith('#l=') ? h.slice(3) : h.startsWith('#share-') ? h.slice(7) : '');
  if (!q) return null;
  return { keys: q.split('-').filter(k => KEYRE.test(k) && valid.has(k)), sample: u.get('sample') === '1' };
}

export default function Plan({ data, buildDate, sampleKeys, site, hints, rules = {}, fees = {}, links = {} }: { data: Data; buildDate: string; sampleKeys: string[]; site: string; hints: ReqHints; rules?: Record<string, EnrolRule[]>; fees?: Record<string, Fee>; links?: Record<string, Partial<Record<ActionKind, ActionLink>>> }) {
  const today = useToday(buildDate);
  const now = useNow(buildDate);
  const valid = useMemo(() => new Set(data.P.map(p => p.k)), [data]);
  const sel = useSelection(sampleKeys, valid);
  const [shared, setShared] = useState<{ keys: string[]; sample: boolean } | null>(null);
  const [msg, setMsg] = useState<{ at: 'share' | 'sub' | 'move'; text: string } | null>(null);
  const [move, setMove] = useState<Move | null>(null);
  const [canShare, setCanShare] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [justDone, setJustDone] = useState('');
  const [importErr, setImportErr] = useState(false);
  // 帶走這份清單: one panel for sharing, moving to another device and the calendar (opened by its button or #share/#move/#subscribe).
  const [take, setTake] = useState<'' | 'share' | 'move' | 'cal'>('');
  const [gNote, setGNote] = useState(false);
  // The list the calendar subscription was made for; null when this browser never subscribed (specs/plan-phase.md PLAN-16).
  const [subbed, setSubbed] = useState<string | null>(null);
  useEffect(() => { setSubbed(readSubscribed()); return onSubscribed(setSubbed); }, []);
  // The section in view, for the sticky section bar.
  const [inView, setInView] = useState('');
  const done = useDone();
  const sites = useSites();
  const status0 = useStatus();
  const cards = useCards();
  // 報考花費: where the visitor starts from and their own fares (stored in this browser only; nothing is estimated for them).
  const [cost, setCostState] = useState<{ home: string; near: string; far: string; night: string }>({ home: '', near: '', far: '', night: '' });
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem('ga116.cost') || 'null'); if (v && typeof v === 'object') setCostState(c => ({ ...c, ...v })); } catch { /* ignore */ } }, []);
  const setCost = (patch: Partial<typeof cost>) => setCostState(c => { const n = { ...c, ...patch }; try { localStorage.setItem('ga116.cost', JSON.stringify(n)); } catch { /* private mode */ } return n; });
  useEffect(() => {
    setShared(sharedKeys(valid)); setCanShare(typeof navigator.share === 'function');
    // A move link opened in a tab already on /plan only changes the fragment, so listen as well.
    // A shared list opened in a tab already on /plan only changes the fragment too.
    const readMove = () => { const m = decodeMove(location.hash, valid); if (m) { setMove(m); scrollTo(0, 0); } else if (location.hash.startsWith('#l=')) setShared(sharedKeys(valid)); };
    const TAKE: Record<string, 'share' | 'move' | 'cal'> = { '#share': 'share', '#move': 'move', '#subscribe': 'cal' };
    if (TAKE[location.hash]) setTake(TAKE[location.hash]);
    readMove(); addEventListener('hashchange', readMove);
    // A link to a folded section opens it first (capture phase, so the scroll that follows lands on the open section).
    const reveal = (id: string) => { const el = id && document.getElementById(id); const d = el && el.closest('details');
      if (d && !d.open) { d.open = true; return el; } return null; };
    const onClick = (e: MouseEvent) => { const a = (e.target as HTMLElement).closest?.('a[href^="#"]'); if (a) reveal(a.getAttribute('href')!.slice(1)); };
    const onHash = () => reveal(location.hash.slice(1))?.scrollIntoView();
    document.addEventListener('click', onClick, true); addEventListener('hashchange', onHash);
    return () => { removeEventListener('hashchange', readMove); removeEventListener('hashchange', onHash); document.removeEventListener('click', onClick, true); };
  }, []);
  const sess = useMemo(() => sessionsOf(data), [data]);
  const keys = shared ? shared.keys : sel.keys;
  const raw: Program[] = keys.map(k => data.P.find(p => p.k === k)!).filter(Boolean);
  // Your own list sits each exam at the 考區 you chose; a shared list shows the brochure's options.
  const ps = shared ? raw : raw.map(p => withSite(p, sites[p.k]));
  // Results the visitor has marked: their own list only; a shared list never carries them.
  const status: Record<string, Status> = shared ? {} : status0;
  const out = (p: Program) => ['out1', 'out', 'declined'].includes(status[p.k]);
  const byId = Object.fromEntries([...data.P, ...ps].map(p => [p.id, p]));
  const byKey = Object.fromEntries(data.P.map(p => [p.k, p]));
  useEffect(() => { if (!shared && raw.length) migrateDone(raw); }, [shared, keys.join('-')]);
  // In a shared view the list lives in the fragment: in-page links scroll instead of replacing it.
  useEffect(() => {
    if (!shared || !location.hash.startsWith('#l=')) return;
    const h = (e: MouseEvent) => { const a = (e.target as HTMLElement).closest?.('a[href^="#"]') as HTMLAnchorElement | null; if (!a) return;
      const el = document.getElementById(a.getAttribute('href')!.slice(1)); if (el) { e.preventDefault(); el.scrollIntoView(); } };
    document.addEventListener('click', h); return () => document.removeEventListener('click', h);
  }, [shared]);
  // Once the sections are on the page: open a folded one the URL points to, and track which open section is in view.
  useEffect(() => {
    const h = location.hash.slice(1), el = h && document.getElementById(h), d = el && el.closest('details');
    if (d && !d.open) { d.open = true; el.scrollIntoView(); }
    const secs = [...document.querySelectorAll<HTMLElement>('.a-main > .sec')];
    if (!secs.length || typeof IntersectionObserver === 'undefined') return;
    const vis = new Map<string, boolean>();
    const io = new IntersectionObserver(es => { for (const e of es) vis.set(e.target.id, e.isIntersecting);
      const top = secs.find(s => vis.get(s.id)); if (top) setInView(top.id); }, { rootMargin: '-120px 0px -55% 0px' });
    secs.forEach(s => io.observe(s));
    return () => io.disconnect();
    // Sections come and go with the list, 考區, results and the day, so the observer is rebuilt on each of them.
  }, [keys.join('-'), !!shared, !!move, JSON.stringify(sites), JSON.stringify(status0), +today]);

  const copy = (at: 'share' | 'sub' | 'move', text: string, ok: string) => {
    const fail = () => setMsg({ at, text: '無法自動複製，請手動選取網址後複製。' });
    try { navigator.clipboard.writeText(text).then(() => setMsg({ at, text: ok }), fail); } catch { fail(); }
  };
  const leave = () => { history.replaceState(null, '', '/plan'); setShared(null); };
  const adopt = (replace: boolean) => { writeSelection(replace ? shared!.keys : [...readSelection(sampleKeys, valid).keys, ...shared!.keys]); leave(); };

  if (move) {
    const nz = Object.keys(move.z).length, cur = sel.keys.length;
    const finish = (take: boolean) => {
      // Keep this screen (and the link) if the browser would not save, and put back whatever was written before it failed.
      if (take) {
        const snap = snapshot(['ga116.sel', 'ga116.done', 'ga116.site', 'ga116.status']);
        if (![writeSelection(move.l), mergeDone(move.d), mergeSites(move.z), move.s ? mergeStatus(move.s, move.l) : true].every(Boolean)) { restore(snap); setImportErr(true); return; }
      }
      history.replaceState(null, '', '/plan'); setMove(null); setImportErr(false);
    };
    return <main class="wrap" id="main"><h1>匯入清單</h1>
      <div class="tile banner">
        <b>這個連結帶有 {move.l.length} 組系所{move.d.length > 0 && `、${move.d.length} 項已完成的步驟`}{nz > 0 && `、${nz} 個考區選擇`}{move.s && Object.keys(move.s).length > 0 && `、${Object.keys(move.s).length} 組放榜結果`}</b>
        <p class="meta" style="margin:4px 0 0">{cur ? `匯入會取代這個瀏覽器目前的清單（${cur} 組）；已勾選的進度會合併，不會被清掉。` : '匯入後，清單、進度、考區與放榜結果會存在這個瀏覽器。'}</p>
        <ul class="plain-ul" style="margin:10px 0 0">{move.l.map(k => data.P.find(p => p.k === k)!).map(p => <li>{p.s} {p.p}</li>)}</ul>
        <div class="tools"><button class="btn pri" onClick={() => finish(true)}>匯入</button><button class="btn" onClick={() => finish(false)}>不要匯入</button></div>
        {importErr && <p class="meta" role="alert" style="margin:10px 0 0"><b>這個瀏覽器無法儲存資料</b>（可能是無痕模式或封鎖了網站資料），匯入沒有完成。請換一般視窗開啟這個連結，或在瀏覽器設定允許本站儲存資料後再試一次。</p>}
      </div></main>;
  }

  if (!ps.length) return <main class="wrap" id="main"><h1>我的清單</h1>
    <div class="empty"><svg width="160" height="56" viewBox="0 0 160 56" fill="none" aria-hidden="true"><path d="M14 28H146" stroke="currentColor" stroke-width="3" stroke-dasharray="6 7" opacity=".45" />{[14, 47, 80, 113, 146].map((x, i) => <circle cx={x} cy="28" r={i ? 8 : 10} fill={i ? 'var(--soft)' : 'var(--coral)'} stroke={i ? 'currentColor' : 'none'} stroke-width="3" opacity={i ? .6 : 1} />)}</svg>
      <p>還沒有加入系所</p><p class="meta" style="font-weight:400">加入想報考的系所，這裡會列出報名步驟、筆試時段和撞期。</p>
      <div class="tools" style="justify-content:center"><a class="btn pri" href="/list">找系所</a><a class="btn" href={`/plan?l=${sampleKeys.join('-')}&sample=1`}>看範例</a></div></div></main>;

  const cl = clashes(ps, sess);
  const firm = cl.filter(c => !c.unknown), maybe = cl.filter(c => c.unknown);
  const tr = trips(ps, sess);
  const ivc = ivClashes(ps.filter(p => !out(p)));
  const ranged = (p: Program) => { const s = span(p.iv); return !!s && +s[0] !== +s[1]; };
  const ivOn = new Set(ivc.filter(c => c.kind !== 'range').flatMap(c => c.ids.map(id => `${byId[id].k}|${c.d}`)));
  const of = offersOf(data, ps, status);
  const regionOf: Record<string, Region> = {};
  for (const p of data.P) { regionOf[p.city] = p.rg; for (const w of p.ws || []) regionOf[w.city] = w.rg; }
  const cities = Object.keys(regionOf).sort((a, b) => 'ˇ北中南東'.indexOf(regionOf[a]) - 'ˇ北中南東'.indexOf(regionOf[b]) || a.localeCompare(b, 'zh-Hant'));
  const co = costOf(ps, fees, cost.home, regionOf);
  const money = (n: number) => n.toLocaleString('zh-TW');
  const price = (v: string) => (/^\d+$/.test(v.trim()) ? +v : null);
  const tripCost = (ts: typeof co.trips) => { const near = price(cost.near), far = price(cost.far), night = price(cost.night);
    let sum = 0, ok = true;
    for (const t of ts) { const fare = t.far ? far : near; if (fare == null || (t.nights && night == null)) ok = false; else sum += fare + t.nights * (night || 0); }
    return ok ? sum : null; };
  const examTotal = tripCost(co.examTrips), ivTotal = tripCost(co.ivTrips);
  const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} 小時${m % 60 ? ` ${m % 60} 分` : ''}` : `${m} 分鐘`);
  // "嘉義（嘉義）" reads oddly: use the full name when the short name is the city.
  const nm = (p: Program) => (p.s === p.city || p.s === p.city.replace('台', '臺') ? p.sf.replace(/^國立/, '') : p.s);
  // "2027-03-05~2027-03-11 17:00" → "3/5–3/11 17:00"
  const rd = (v: string) => v.replace(/\d{4}-0?(\d+)-0?(\d+)/g, '$1/$2').replace('~', '–');
  const fd2 = (D: Date) => `${md(D)}（${WK[D.getDay()]}）`;
  const hhmm = (D: Date) => `${D.getHours()}:${String(D.getMinutes()).padStart(2, '0')}`;
  const dd = (d: string) => { const D = new Date(d + 'T00:00:00'); return `${md(D)}（${WK[D.getDay()]}）`; };
  const bl = ps.flatMap(p => blocks(p, sess[p.id]));
  const days = [...new Set(bl.map(b => b.d))].sort();
  const pos = (m: number) => Math.max(0, Math.min(100, (m - 480) / 720 * 100));
  const axis = <div class="axis">{[8, 10, 12, 14, 16, 18, 20].map(h => <span style={{ left: `${pos(h * 60)}%` }}>{h}</span>)}</div>;

  const tasks = tasksOf(data, ps, hints, status);
  // 初試 options only for groups announced in two stages.
  const statusOpts = (p: Program): Status[] => { const w = span(p.wr), f = span(p.fr);
    return [...(w && f && +w[0] !== +f[0] ? ['pass1', 'out1'] as Status[] : []), 'admit', 'wait', 'out', 'enrolled', 'declined']; };
  const own = !shared;
  const isDone = (t: Task) => own && done.has(t.id);
  const nDone = tasks.filter(isDone).length;
  const nextTask = nextOf(tasks, now, isDone);
  // Steps whose date has passed fold away by default, so the list opens on what is still ahead.
  const past = (t: Task) => endsAt(t) < +now;
  const nPast = tasks.filter(past).length;
  const shown = tasks.filter(t => !(hideDone && isDone(t)) && (showPast || !past(t)));
  const due = (t: Task) => {
    const n = daysBetween(today, t.d[1]);
    if (isDone(t)) return <span class="badge b-done">已完成</span>;
    if (endsAt(t) < +now) return <span class="badge b-mut">日期已過</span>;
    if (t.id.endsWith('|iv') && ivOn.has(`${t.id.split('|')[0]}|${ymd(t.d[0])}`)) return <a class="badge b-or" href="#ivclash">口試撞期</a>;
    if (t.kind !== 'deadline') return n <= 14 ? <span class="badge b-mut">{n === 0 ? '今天' : `${n} 天後`}</span> : null;
    return n === 0 ? <span class="badge b-red">今天截止</span> : n <= 3 ? <span class="badge b-red">剩 {n} 天</span> : n <= 14 ? <span class="badge b-or">剩 {n} 天</span> : null;
  };
  // The official system where this step is done, when the brochure names one (checked https *.edu.tw links only).
  // Review and enrolment get one only where the brochure says that step is done online (data/step_modes.csv, see modes.ts):
  // elsewhere it is done by post or in person, and a wrong link misleads more than none.
  const ACT: Record<string, ActionKind> = { registration: 'registration', payment: 'registration', document_upload: 'registration', admission_ticket: 'ticket', exam_room_notice: 'ticket', wr: 'results', fr: 'results' };
  const linkOf = (t: Task) => { const [k, step] = t.id.split('|'); const c = byKey[k]?.c ?? k; const a = ACT[step];
    // 複查 and the first 報到 step: only where the brochure says the step is done online (specs/step-links.md).
    if (byKey[k] && (step === 'review' || t.id === `${k}|enrol`)) return stepLink(byKey[k], step as ModeStep, data.SM, links[c]);
    return a ? links[c]?.[a] ?? (a === 'ticket' ? links[c]?.registration : undefined) : undefined; };
  const go = (t: Task) => { const u = linkOf(t); const w = u?.query ? '線上查詢' : '前往系統';
    return u && !isDone(t) && endsAt(t) >= +now ? <a class="badge b-mut go" href={u.url} target="_blank" rel="noopener" aria-label={`${t.who}${t.title}：${w}（學校網站，另開視窗）`}>{w}</a> : null; };
  const taskRow = (t: Task) => {
    const one = +t.d[0] === +t.d[1], dn = isDone(t);
    // A range sits on two lines so a long one (12/30–1/27) never runs into the step name.
    const date = one ? <span class="d n">{md(t.d[0])}<small>週{WK[t.d[0].getDay()]}</small></span> : <span class="d n rng">{md(t.d[0])}–<br />{md(t.d[1])}</span>;
    const body = <span class="t">{t.who} {t.title}<small>{t.sub}</small>{t.hint && <small class="hint">{t.hint}</small>}</span>;
    // The badge stays outside the <label>: a link inside it would be a second focus stop read as part of the checkbox name.
    return own
      ? <div class={`task${dn ? ' done' : ''}`}><label class="task-l"><input type="checkbox" checked={dn} onChange={() => { setJustDone(dn ? '' : `${t.who} ${t.title}`); toggleDone(t.id); }} />{date}{body}</label><span class="task-b">{due(t)}{go(t)}</span></div>
      : <div class="task ro">{date}{body}<span class="task-b">{due(t)}{go(t)}</span></div>;
  };
  const ks = keys.join('-');
  const printSheet = () => { setShowPast(true); setTimeout(() => print(), 50); };
  // Remember which list the calendar was subscribed for (own list only), so a later change can be flagged.
  const subbedNow = () => { if (own) { writeSubscribed(keys); setSubbed(listId(keys)); } };
  const shareUrl = `${site}/plan#l=${ks}`;
  // The one-off .ics is built here in the browser, so downloading it sends nothing anywhere.
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buildIcs(data, keys, new Date(), status)], { type: 'text/calendar;charset=utf-8' }));
    a.download = 'grad-admission-116.ics'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const picked = raw.filter(p => p.ws?.length > 1);
  const subUrl = `${site}/ics?l=${ks}`;
  const wc = subUrl.replace(/^https?:/, 'webcal:');
  // Every tick of these groups and their schools travels, including steps a marked result now hides or that only a
  // different mark would show, so changing the mark on the other device brings them back.
  const codes = [...new Set(ps.map(p => p.c))];
  const moveUrl = `${site}/plan#${encodeMove(keys, done, sites, [...done].filter(id => { const h = id.split('|')[0]; return keys.includes(h) || codes.includes(h); }), status)}`;

  // Sections in the order the season makes them matter for this list (specs/plan-phase.md): during registration the
  // checklist and clashes first, after the written exams interviews and enrolment move up.
  const phase = listPhase(data, ps.filter(p => !out(p)), now);
  const order = phase === 'result' ? ['season', 'offers', 'review', 'ivclash', 'progress', 'clash', 'travel', 'exams', 'cost']
    : phase === 'exam' ? ['season', 'clash', 'travel', 'progress', 'exams', 'ivclash', 'offers', 'review', 'cost']
    : ['season', 'clash', 'travel', 'progress', 'exams', 'cost', 'ivclash', 'offers', 'review'];
  const rv = ps.flatMap(p => (data.R || []).filter(r => r.k === p.k).map(r => ({ p, r })));
  // Sections whose whole time is behind fold into one line after the open ones.
  // A ranged interview clash lasts until the later of the two interview windows ends, not just its first shared day.
  const ivEnd = (c: (typeof ivc)[number]) => c.kind !== 'range' ? c.d : c.ids.map(i => span(byId[i].iv)).filter((x): x is [Date, Date] => !!x).map(x => ymd(x[1])).sort().pop() ?? c.d;
  const fold = foldedOf(data, ps, now, { examDays: days, ivDays: ivc.map(ivEnd), reviewEnds: rv.map(({ r }) => r.en) });
  // The window the visitor's marked result points to: 初試未通過 → 初試 review, 未錄取／備取 → 最終 review.
  const rvMine = (p: Program, stage: string) => (status[p.k] === 'out1' && stage === '初試') || ((status[p.k] === 'out' || status[p.k] === 'wait') && stage === '最終');
  const rvWhen = (st: string, en: string) => st ? `${rd(st)}–${rd(en)}`.replace(/^(\d+\/\d+)( [\d:]+)?–\1 /, '$1$2–') : `${rd(en)} 前`;
  // 考區 is chosen at registration: once a group's registration has closed it can only be recorded, not changed (PLAN-21).
  const regs = registrationOf(data);
  const siteLocked = (p: Program) => regState(regs[p.c], now) === 'closed';
  const canFix = (t: (typeof tr)[number]) => !!t.fix && !t.fix.some(f => siteLocked(byId[f.id]));
  // Pressing the suggestion (in 要處理的事 only) records the 考區 that avoids the trip; the select in 清單 undoes it.
  const fixBtn = (t: (typeof tr)[number]) => t.fix ? <button class="btn sm" onClick={() => { const before = t.fix!.map(f => [byId[f.id].k, sites[byId[f.id].k] || ''] as const);
    if (!t.fix!.map(f => writeSite(byId[f.id].k, f.city)).every(Boolean)) { notify({ text: SAVE_FAIL }); return; }
    notify({ text: t.fix!.map(f => `${nm(byId[f.id])}改選${f.city}考區`).join('、'), undo: () => before.forEach(([k, c]) => writeSite(k, c)) }); }}>{t.fix.map(f => `${nm(byId[f.id])}改選${f.city}考區`).join('、')}</button> : null;
  // After a result is marked, say once what changed in 備考進度 instead of explaining it in advance.
  const statusMsg = (p: Program, v: Status | '') => {
    const hasRv = (data.R || []).some(r => r.k === p.k);
    return v === 'admit' || v === 'enrolled' ? `${p.s}的報到步驟已加進備考進度。`
      : v === 'wait' ? `${p.s}的遞補步驟${hasRv ? '與成績複查期限' : ''}已加進備考進度。`
      : v === 'out' || v === 'out1' ? `${p.s}之後用不到的步驟已收起${hasRv ? '，成績複查期限已加進備考進度' : ''}。`
      : v === 'declined' ? `${p.s}之後的步驟已收起。` : ''; };
  // Every result change says what it did, with undo back to the mark before (specs/undo-toast.md TOAST-04).
  const markResult = (p: Program, v: Status | '') => { const before = status0[p.k] || '';
    if (!writeStatus(p.k, v)) { notify({ text: SAVE_FAIL }); return; }
    notify({ text: statusMsg(p, v) || `${p.s} ${p.p}標為${v ? STATUS_LABEL[v] : '還沒放榜'}`, undo: () => { writeStatus(p.k, before); } }); };
  const S: Record<string, preact.JSX.Element | false | null> = {
    season: (ps.length > 1 && <section class="sec" id="season"><h2>整季總覽</h2>
          <SeasonChart data={data} ps={ps} clashes={cl} rows={of.rows} squeezes={of.squeezes} today={today} /></section>),
    clash: (cl.length > 0 && <section class="sec" id="clash"><h2>撞期明細</h2>
          {cl.map(c => { const [a, b] = c.ids.map(i => byId[i]); const D0 = new Date(c.d + 'T00:00:00');
            return <div class={`clash${c.unknown ? ' maybe' : ''}`}>
              <div class="ch"><span class="n">{md(D0)}</span>（{WK[D0.getDay()]}）<b>{a.s} × {b.s}</b><span class={`badge ${c.unknown ? 'b-or' : 'b-red'}`}>{c.unknown ? '可能撞期' : '確認撞期'}</span></div>
              <div class="meta">{a.p}<br />{b.p}</div>
              {c.unknown ? <p class="meta" style="margin:6px 0 0">一校各科時段未公告，公告後會重新檢查。</p>
                : <ul class="segs">{c.segs.map(s => <li class="n">{s}</li>)}</ul>}
              {a.c === b.c && !c.unknown && c.diff && <p class="meta" style="margin:6px 0 0">同校兩組同一時段考不同科目，只能擇一應考。</p>}
              {a.c === b.c && !c.unknown && c.same && <p class="meta" style="margin:6px 0 0"><b>同校同科同時段</b>：兩組分開入座，只能進一間試場（例：台大只採計入座組別的成績）。{a.s}簡章沒寫可共用成績，就視為擇一。</p>}
              {siteText(a) !== siteText(b) && <p class="meta" style="margin:6px 0 0">筆試地點：{a.s} {siteText(a)}；{b.s} {siteText(b)}。</p>}
            </div>; })}
        </section>),
    travel: (tr.length > 0 && <section class="sec" id="travel"><h2>交通提醒</h2>
          {tr.map(t => { const [a, b] = t.ids.map(i => byId[i]); const [first, second] = t.kind === 'same' && t.cities[0] !== siteText(a).split('、')[0] && t.cities[0] === (b.ws[0]?.city || b.city) ? [b, a] : t.kind === 'next' && t.cities[0] !== (a.ws[0]?.city || a.city) ? [b, a] : [a, b];
            const tip = canFix(t) && t.fix!.map(f => `${nm(byId[f.id])}選${f.city}考區`).join('、');
            return <div class={`clash trip${canFix(t) ? ' maybe' : ''}`}>
              <div class="ch"><span class="n">{dd(t.d)}</span>{t.kind === 'next' && <>→<span class="n">{dd(t.d2!)}</span></>}<b>{nm(first)}（{t.cities[0]}）→ {nm(second)}（{t.cities[1]}）</b>
                <span class={`badge ${canFix(t) ? 'b-mut' : t.kind === 'same' && t.gap! < 120 ? 'b-red' : 'b-or'}`}>{t.kind === 'same' ? '同日兩地' : '隔天換地'}</span></div>
              <p class="meta" style="margin:4px 0 0">{t.kind === 'same'
                ? <>同一天上午、下午分在兩地，前一場結束到下一場開始只有 <b class="n">{dur(t.gap!)}</b>{t.gap! < 120 && !canFix(t) ? '，很可能來不及移動，可能需要擇一應考。' : '，請確認交通時間來得及。'}</>
                : <>前一天在{t.cities[0]}考完，隔天要到{t.cities[1]}應考，請預留交通與住宿。</>}</p>
              {tip && <p class="meta" style="margin:4px 0 0">報名時{tip}就能避開。</p>}
            </div>; })}
        </section>),
    ivclash: (ivc.length > 0 && <section class="sec" id="ivclash"><h2>口試撞期</h2>
          {ivc.map(c => { const [a, b] = c.ids.map(i => byId[i]); const D0 = new Date(c.d + 'T00:00:00'); const sameSchool = a.c === b.c;
            const badge = c.kind === 'range' ? <span class="badge b-mut">系所排日</span> : c.far ? <span class="badge b-red">同日兩地</span> : <span class="badge b-or">同日同城</span>;
            const what = c.kind === 'range'
              ? (() => { const r = ranged(a) ? a : b, o = r === a ? b : a, oIv = ymd(span(o.iv)?.[0] ?? new Date(0)) === c.d;
                return <>{nm(r)}的口試由系所在 <span class="n">{fspan(r.iv)}</span> 之間排定，可能排到 {md(D0)}；這天{nm(o)}有{oIv ? '口試' : '筆試'}（{o === a ? c.cities[0] : c.cities[1]}）。收到通知前，可以先向系所說明另有考試。</>; })()
              : c.kind === 'exam'
                ? sameSchool ? <>{a.s}一組口試、一組筆試在同一天。簡章沒有保證兩者錯開，口試時段公告後請立刻比對，必要時向系所詢問。</>
                : <>{nm(a)}的口試（{c.cities[0]}）和{nm(b)}的筆試（{c.cities[1]}）在同一天。{c.far ? '兩地很可能趕不及，收到口試時段後請向系所詢問能否調整。' : '同在一個城市，時段錯開才能兼顧，收到口試時段後再確認。'}</>
                : sameSchool ? <>{a.s}兩組在同一天口試，請向系所確認時段是否錯開。</>
                  : <>同一天在{c.far ? `${c.cities[0]}和${c.cities[1]}` : c.cities[0]}口試。{c.far ? '兩地很可能趕不及，收到時段後請向系所詢問能否調整。' : '時段錯開就能兩場都到，收到時段後再確認。'}</>;
            return <div class={`clash${c.far && c.kind !== 'range' ? '' : ' maybe'}`}>
              <div class="ch"><span class="n">{md(D0)}</span>（{WK[D0.getDay()]}）<b>{nm(a)} × {nm(b)}</b>{badge}</div>
              <div class="meta">{a.p}{c.kind === 'exam' ? '（口試）' : ''}<br />{b.p}{c.kind === 'exam' ? '（筆試）' : ''}</div>
              <p class="meta" style="margin:6px 0 0">{what}</p></div>; })}
        </section>),
    progress: (<section class="sec" id="progress"><div class="sec-h"><h2>備考進度{own && <span class="meta prog-n">已完成 <b class="n">{nDone}</b>／{tasks.length}</span>}</h2>
          {own && nDone > 0 && <label class="hide-done"><input type="checkbox" checked={hideDone} onChange={() => setHideDone(!hideDone)} />隱藏已完成</label>}</div>
          <div class="tasks">{(showAll || showPast ? shown : shown.slice(0, 8)).map(taskRow)}</div>
          {!showAll && !showPast && shown.length > 8 && <button class="btn" style="margin:10px 10px 0 0" onClick={() => setShowAll(true)}>顯示其餘 {shown.length - 8} 項</button>}
          {nPast > 0 && <button class="btn" style="margin-top:10px" onClick={() => setShowPast(!showPast)}>{showPast ? '收起已過日期的項目' : `顯示已過日期的 ${nPast} 項`}</button>}
        </section>),
    exams: (<section class="sec" id="exams"><h2>筆試時段</h2>
          {days.length ? days.map(d => {
            const D0 = new Date(d + 'T00:00:00'), ids = [...new Set(bl.filter(b => b.d === d).map(b => b.id))], n = daysBetween(today, D0);
            return <div class="board"><div class="d n">{md(D0)}<small>週{WK[D0.getDay()]}，{n >= 0 ? `${n} 天後` : '已結束'}</small></div><div>{axis}
              {ids.map(id => { const p = byId[id], bs = bl.filter(b => b.d === d && b.id === id);
                return <div class="row"><div class="who">{p.s} {p.p} <span class="meta">{siteText(p)}</span></div>
                  <div class="track">{bs.map((b, i) => <div class={`blk${b.u ? ' u' : ''}`} style={{ left: `${pos(b.a)}%`, width: `${pos(b.b) - pos(b.a)}%` }} title={`${b.ta ? `${b.ta}–${b.tb} ` : ''}${b.sj}`}>
                    {/* Only the minutes that overlap another group's paper are marked, so a long paper that clashes for ten minutes reads as such. */}
                    {!b.u && bl.filter(o => overlaps(o, b)).map(o => { const a = Math.max(o.a, b.a), z = Math.min(o.b, b.b);
                      return <i class={`ov${o.u ? ' u' : ''}`} style={{ left: `${(a - b.a) / (b.b - b.a) * 100}%`, width: `${(z - a) / (b.b - b.a) * 100}%` }} />; })}
                    <span class="full">{b.sj}</span><span class="short n">{b.u ? '?' : i + 1}</span></div>)}</div>
                  <ol class="subj">{bs.map((b, i) => <li>{b.u ? '各科時段尚未公告' : <><span class="short n">{i + 1}</span><span class="n">{b.ta}–{b.tb}</span> {b.sj}</>}</li>)}</ol></div>; })}
            </div></div>;
          }) : <p>清單中的系所都免筆試。</p>}
          {own && days.length > 0 && <div class="ecard" id="card"><h3>應試卡</h3>
            {ps.filter(p => bl.some(b => b.id === p.id)).map(p => <fieldset class="ec-row"><legend>{p.s} {p.p}</legend>
              <label>試場<input maxLength={60} placeholder="例：綜合大樓 302" value={cards[p.k]?.room || ''} onInput={e => writeCard(p.k, { ...cards[p.k], room: (e.target as HTMLInputElement).value })} /></label>
              <label>准考證號<input maxLength={30} inputMode="text" value={cards[p.k]?.no || ''} onInput={e => writeCard(p.k, { ...cards[p.k], no: (e.target as HTMLInputElement).value })} /></label></fieldset>)}
            <div class="tools"><button class="btn" onClick={() => { document.body.classList.add('print-card'); addEventListener('afterprint', () => document.body.classList.remove('print-card'), { once: true }); setTimeout(() => print(), 50); }}>列印應試卡</button><span class="meta tools-note">只存在這個瀏覽器</span></div></div>}
        </section>),
    cost: (<section class="sec" id="cost"><h2>報考花費</h2>
          <div class="tscroll"><table class="dtable cost-t"><thead><tr><th>系所組</th><th>報名費（元）</th><th>若進口試另繳（元）</th></tr></thead>
            <tbody>{co.fees.map(({ p, f }) => <tr><td>{p.s} {p.p}{f.note && <div class="meta">減免：{f.note}</div>}</td><td class="n">{money(f.base)}</td><td class="n">{f.second ? money(f.second) : '—'}</td></tr>)}</tbody>
            <tfoot><tr><th>合計</th><th class="n">{money(co.base)} 元</th><th class="n">{co.second ? `${money(co.second)} 元` : '—'}</th></tr></tfoot></table></div>
          {co.missing.length > 0 && <p class="meta">{co.missing.map(p => p.s).join('、')}的報名費未載明，未計入。</p>}
          <div class="cost-in">
            <label>從哪裡出發<select value={cost.home} onChange={e => setCost({ home: (e.target as HTMLSelectElement).value })}><option value="">選擇城市</option>{cities.map(c => <option value={c}>{c}</option>)}</select></label>
            {cost.home && <>
              <label>區內來回交通<input inputMode="numeric" placeholder="自己填，元／趟" value={cost.near} onInput={e => setCost({ near: (e.target as HTMLInputElement).value })} /></label>
              <label>跨區來回交通<input inputMode="numeric" placeholder="自己填，元／趟" value={cost.far} onInput={e => setCost({ far: (e.target as HTMLInputElement).value })} /></label>
              <label>住宿<input inputMode="numeric" placeholder="自己填，元／晚" value={cost.night} onInput={e => setCost({ night: (e.target as HTMLInputElement).value })} /></label></>}
          </div>
          {cost.home && <>
            {([['筆試', co.examTrips], ['若進入口試', co.ivTrips]] as const).map(([lab, ts]) => <div class="cost-trips"><h3>{lab}：{ts.length ? `${ts.length} 趟` : '不必離開' + cost.home}{ts.some(t => t.nights) && `，約住 ${ts.reduce((n, t) => n + t.nights, 0)} 晚`}</h3>
              {ts.length > 0 && <ul class="plain-ul">{ts.map(t => <li><span class="n">{t.undated ? '日期未定' : t.days.length > 1 ? `${md(new Date(t.days[0] + 'T00:00:00'))}–${md(new Date(t.days[t.days.length - 1] + 'T00:00:00'))}` : dd(t.days[0])}</span> {t.city}（{t.who.join('、')}）<span class="meta">{t.far ? `，跨區，約住 ${t.nights} 晚（考前一晚）` : '，區內'}{t.iv && `；${t.iv.join('、')}同日口試，不另算一趟`}</span></li>)}</ul>}</div>)}
            <p class="cost-sum">筆試階段約 <b class="n">{money(co.base + (examTotal ?? 0))}</b> 元{examTotal == null && co.examTrips.length > 0 && <span class="meta">（只含報名費；填入交通與住宿金額後會加總）</span>}
              {(co.second > 0 || co.ivTrips.length > 0) && <>；若都進入口試，另需約 <b class="n">{money(co.second + (ivTotal ?? 0))}</b> 元{ivTotal == null && co.ivTrips.length > 0 && <span class="meta">（只含口試費）</span>}</>}。</p>
          </>}
          {cost.home && <p class="meta">跨區（北、中、南、東）應考算考前住一晚。</p>}
        </section>),
    review: (rv.length > 0 && <section class="sec" id="review"><h2>成績複查</h2>
          <div class="tscroll"><table class="dtable offers-t"><thead><tr><th>系所組</th><th class="nw">階段</th><th>申請期間</th><th>方式</th></tr></thead>
            <tbody>{rv.map(({ p, r }) => <tr class={rvMine(p, r.stage) ? 'hit' : out(p) && !rvMine(p, r.stage) ? 'gone' : ''}><td>{p.s} {p.p}{rvMine(p, r.stage) && <span class="badge b-or" style="margin-left:6px">適用</span>}</td><td class="nw">{r.stage}</td><td class="n">{rvWhen(r.st, r.en)}</td><td>{r.how}{r.fee && <div class="meta">{r.fee}</div>}</td></tr>)}</tbody></table></div>
        </section>),
    offers: (<section class="sec" id="offers"><h2>放榜與報到</h2>
          {of.squeezes.map(q => { const by = new Map<string, Date>(); for (const w of q.waiting) if (!by.has(w.p.s)) by.set(w.p.s, w.fr);
            const wd = (rules[q.c] || []).filter(r => r.item === 'withdraw' || r.item === 'multi');
            return <div class="clash maybe">
              <div class="ch"><span class="n">{fd2(q.byEnd)}</span><b>{q.s}要先決定</b><span class="badge b-or">先報到、後放榜</span></div>
              <p class="meta" style="margin:4px 0 0">若錄取{q.mine.map(p => p.p).join('、')}，要在 <b class="n">{md(q.byEnd)}{q.byEnd.getHours() === 23 && q.byEnd.getMinutes() === 59 ? '' : ` ${hhmm(q.byEnd)}`}</b> 前完成{q.s}的報到（{q.by.n.replace(/（.*$/, '')}）。這時{[...by].map(([s, d]) => `${s}（${md(d)} 放榜）`).join('、')}還沒放榜。</p>
              {wd.length > 0 ? <ul class="segs">{wd.map(r => <li>{RULE_LABEL[r.item]}：{r.value}{r.date && `（${rd(r.date)}）`}</li>)}</ul>
                : <p class="meta" style="margin:4px 0 0">報到後能否放棄、怎麼放棄，請先看{q.s}簡章的報到規定。</p>}
            </div>; })}
          <div class="tscroll"><table class="dtable offers-t"><thead><tr><th>系所組</th><th>放榜</th><th>報到截止（若錄取）</th>{own && <th>我的結果</th>}</tr></thead>
            <tbody>{of.rows.map(r => <tr class={out(r.p) ? 'gone' : ''}><td>{r.p.s} {r.p.p}</td><td class="n">{r.fr ? fd2(r.fr) : '未載明'}</td>
              <td>{r.byEnd ? <><span class="n">{fd2(r.byEnd)}{!(r.byEnd.getHours() === 23 && r.byEnd.getMinutes() === 59) && ` ${hhmm(r.byEnd)}`}</span><div class="meta">{r.by!.n}</div>
                {r.later.map(m => { const e = deadlineEnd(m.en || m.st)!; return <div class="meta">之後還要：<span class="n">{fd2(e)}{!(e.getHours() === 23 && e.getMinutes() === 59) && ` ${hhmm(e)}`}</span> {m.n}</div>; })}</> : <span class="meta">簡章未載明，依錄取通知</span>}
                {!out(r.p) && (() => { const w = waitFor(r.p, data.W); const l = lastText(w.last); return <div class="meta">{waitLine(w)}{l && `；${l}`}</div>; })()}
                {status[r.p.k] === 'wait' && <div class="meta">備取看「若備取」這一行。</div>}</td>
              {own && <td><select class="st-pick" aria-label={`${r.p.s} ${r.p.p} 的結果`} value={status[r.p.k] || ''} onChange={e => { const v = (e.target as HTMLSelectElement).value as Status | ''; markResult(r.p, v); }}>
                <option value="">還沒放榜</option>{statusOpts(r.p).map(x => <option value={x}>{STATUS_LABEL[x]}</option>)}</select>
                {status[r.p.k] === 'wait' && <div class="meta wait-tip">遞補上、報到後改標「已報到」</div>}</td>}</tr>)}</tbody></table></div>
          {ps.some(p => rules[p.c]?.length) && <details class="ch-table"><summary>各校報到、遞補與放棄規定</summary>
            {[...new Set(ps.map(p => p.c))].filter(c => rules[c]?.length).map(c => <div class="rules"><h3>{ps.find(p => p.c === c)!.s}</h3>
              <ul class="plain-ul">{rules[c].map(r => <li><b>{RULE_LABEL[r.item]}</b>{r.stage !== '全部' && <span class="meta">（{r.stage}）</span>}：{r.value}{r.date && <span class="n">（{rd(r.date)}）</span>}</li>)}</ul></div>)}
</details>}
        </section>),
  };
  const openK = order.filter(k => S[k] && !fold.has(k as FoldKey)), foldK = order.filter(k => S[k] && fold.has(k as FoldKey));
  const FOLD: Record<FoldKey, string> = { cost: `報名費合計 ${money(co.base)} 元`, clash: '筆試已結束', travel: '筆試已結束', exams: days.length ? `${days.length} 天筆試已結束` : '清單中的系所都免筆試', ivclash: '口試已結束', review: '複查期限已過' };
  const LABEL: Record<string, string> = { season: '整季總覽', clash: '撞期明細', travel: '交通提醒', ivclash: '口試撞期', progress: '備考進度', exams: '筆試時段', cost: '報考花費', offers: '放榜與報到', review: '成績複查' };
  const left = (t: Task) => { const n = daysBetween(today, t.d[1]); return n <= 14 ? (n === 0 ? '今天' : `剩 ${n} 天`) : ''; };
  // 要處理的事: what needs acting on, each with the one thing to do about it.
  const todo: preact.JSX.Element[] = [];
  if (own && nextTask) todo.push(<li><span class="k r">下一步</span><span><b class="n">{md(nextTask.d[1])}</b> 前，{nextTask.who}{nextTask.title}{dueTime(nextTask) && `，${dueTime(nextTask)} 截止`}{left(nextTask) && <span class="due">{left(nextTask)}</span>}</span><span class="todo-b">{go(nextTask)}</span></li>);
  // Letters due within 30 days and not yet ticked: the one step that depends on someone else.
  for (const t of tasks.filter(t => t.id.endsWith('|rec') && t !== nextTask && !isDone(t) && endsAt(t) >= +now && daysBetween(today, t.d[1]) <= 30)) {
    const n = daysBetween(today, t.d[1]);
    todo.push(<li class="rec"><span class="k r">推薦信</span><span><span class="n">{md(t.d[1])}{dueTime(t) && ` ${dueTime(t)}`}</span> 前，{t.who} {t.sub.replace(/^截止 \d\d:\d\d，/, '')}：{t.hint}<span class={`due${n <= 3 ? '' : ' m'}`}>{n === 0 ? '今天截止' : `剩 ${n} 天`}</span></span><span class="todo-b" /></li>);
  }
  const exOn = !fold.has('clash');
  if (exOn && firm.length) todo.push(<li><span class="k r">撞期</span><span>筆試確認撞期 <b class="n">{firm.length}</b> 處</span><span class="todo-b"><a class="btn sm" href="#clash">看明細</a></span></li>);
  if (exOn && maybe.length) todo.push(<li><span class="k">撞期</span><span><b class="n">{maybe.length}</b> 處時段未公告，公告後重新檢查</span><span class="todo-b"><a class="btn sm" href="#clash">看明細</a></span></li>);
  for (const t of exOn ? tr : []) { const [c0, c1] = t.cities;
    todo.push(<li><span class="k">交通</span><span>{t.kind === 'next' ? <><span class="n">{dd(t.d)}</span>{c0} → <span class="n">{dd(t.d2!)}</span>{c1}</> : <><span class="n">{dd(t.d)}</span>同日 {c0} → {c1}</>}</span><span class="todo-b">{own && canFix(t) ? fixBtn(t) : <a class="btn sm" href="#travel">看細節</a>}</span></li>); }
  // 考區 not recorded yet, picked right here while exams are ahead; the select in 清單 stays for changing it.
  for (const p of own && exOn ? raw.filter(p => p.ws?.length > 1 && !sites[p.k] && !out(p)) : []) todo.push(<li class="site-todo"><span class="k">考區</span><span>{p.s} {p.p}</span><span class="todo-b">
    <select aria-label={`${siteLocked(p) ? '記下' : '選擇'} ${p.s} ${p.p} 的筆試考區`} value="" onChange={e => writeSite(p.k, (e.target as HTMLSelectElement).value)}>
      <option value="">{siteLocked(p) ? '記下報名時選的考區' : '選筆試考區'}</option>{p.ws.map(w => <option value={w.city}>{w.city}</option>)}</select></span></li>);
  if (ivc.length && !fold.has('ivclash')) todo.push(<li><span class="k">口試</span><span>進入口試後有 <b class="n">{ivc.length}</b> 處要留意</span><span class="todo-b"><a class="btn sm" href="#ivclash">看細節</a></span></li>);
  // Results out but not marked: 初試 for two-stage groups, then the final list (also after 初試通過).
  for (const p of own ? raw : []) {
    const w = span(p.wr), f = span(p.fr), st = status[p.k], two = !!w && !!f && +w[0] !== +f[0];
    const fin = !!f && daysBetween(today, f[0]) <= 0 && (!st || (two && st === 'pass1'));
    const at = fin ? f![0] : two && !st && daysBetween(today, w![0]) <= 0 ? w![0] : null;
    if (!at) continue;
    todo.push(<li class="res-todo"><span class="k">結果</span><span>{p.s} {p.p}　<span class="n">{md(at)}</span> {fin ? '' : '初試'}已放榜</span><span class="todo-b">
      <select aria-label={`標記 ${p.s} ${p.p} 的結果`} value="" onChange={e => { const v = (e.target as HTMLSelectElement).value as Status; markResult(p, v); }}>
        <option value="">標記結果</option>{statusOpts(p).filter(x => !(fin && x === 'pass1')).map(x => <option value={x}>{STATUS_LABEL[x]}</option>)}</select></span></li>);
  }
  // The calendar subscription is built from the list: once the list changes, the old one no longer matches.
  if (own && subbed && subbed !== listId(keys)) todo.push(<li class="sub-todo"><span class="k">行事曆</span><span>清單改過，行事曆訂閱還是舊的</span><span class="todo-b">
    <button class="btn sm" onClick={() => { setTake('cal'); requestAnimationFrame(() => document.getElementById('take')?.scrollIntoView()); }}>重新訂閱</button></span></li>);
  return <main class="wrap" id="main">
    <div class="plan-head">
      <h1>{shared ? (shared.sample ? '撞期範例' : '分享的清單') : '我的清單'}</h1>
      <div class="tools ph-acts">
        {own && <a class="btn" href="/list">找系所</a>}
        {own && ps.length > 1 && <a class="btn" href={`/compare#l=${ps.map(p => p.k).join('-')}`}>並排比較</a>}
        {own && <button class="btn wide-only" onClick={printSheet}>列印考程表</button>}
        <button class={`btn${take ? ' pri' : ''}`} aria-expanded={!!take} aria-controls="take" onClick={() => setTake(take ? '' : 'share')}>帶走這份清單</button>
      </div>
    </div>
    {shared && <div class="tile banner">
      <b>{shared.sample ? `撞期範例（${ps.length} 組）` : `分享的清單（${ps.length} 組）`}</b>
      {shared.sample && <p class="meta" style="margin:4px 0 0">以四個系所組示範撞期檢查。</p>}
      <div class="tools"><button class="btn pri" onClick={() => adopt(true)}>{sel.keys.length > 0 ? '用這份清單取代目前清單' : '採用這份清單'}</button>{sel.keys.length > 0 && <button class="btn" onClick={() => adopt(false)}>合併到我的清單</button>}
        <a class="btn" href="/plan" onClick={e => { e.preventDefault(); leave(); }}>返回我的清單（{sel.keys.length} 組）</a></div></div>}
    {take && <section class="take" id="take" aria-label="帶走這份清單">
      <div class="seg" role="group" aria-label="帶走方式">
        <button class="chip" aria-pressed={take === 'share'} onClick={() => setTake('share')}>傳給別人</button>
        {own && <button class="chip" aria-pressed={take === 'move'} onClick={() => setTake('move')}>我的其他裝置</button>}
        <button class="chip" aria-pressed={take === 'cal'} onClick={() => setTake('cal')}>行事曆</button>
      </div>
      {take === 'share' && <div id="share">
        <input type="text" readOnly class="url" value={shareUrl} aria-label="分享網址" onFocus={e => (e.target as HTMLInputElement).select()} />
        <ShareBar url={shareUrl} title={`${ps.length} 個碩士班的考試清單`} label="分享清單" />
        <p class="meta">只含系所，不含你的勾選{picked.length > 0 && '與考區'}。</p></div>}
      {take === 'move' && own && <div id="move">
        <div class="tools" style="margin-top:0"><button class="btn pri" onClick={() => copy('move', moveUrl, '已複製，傳給自己後在另一台裝置打開。')}>複製轉移連結</button>
          {canShare && <button class="btn" onClick={() => navigator.share({ title: '我的碩士班考試清單', url: moveUrl }).catch(() => {})}>傳到其他 App</button>}</div>
        {msg?.at === 'move' && <p class="meta" role="status">{msg.text}</p>}
        {msg?.at === 'move' && msg.text.startsWith('無法') && <input type="text" readOnly class="url" value={moveUrl} aria-label="轉移網址" onFocus={e => (e.target as HTMLInputElement).select()} />}
        <p class="meta">清單只存在這個瀏覽器。這個連結連勾選、考區和結果一起帶走，只傳給自己。</p></div>}
      {take === 'cal' && <div id="subscribe">
        <input type="text" readOnly class="url" value={subUrl} aria-label="訂閱網址" onFocus={e => (e.target as HTMLInputElement).select()} />
        <div class="tools"><button class="btn pri" onClick={() => { subbedNow(); copy('sub', subUrl, '已複製，貼到行事曆的「新增訂閱」。'); }}>複製訂閱網址</button>
          <a class="btn" href={wc} onClick={subbedNow}>Apple 行事曆</a>
          <a class="btn" href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(wc)}`} target="_blank" rel="noopener" onClick={() => { subbedNow(); setGNote(true); }}>Google 日曆</a>
          <a class="btn" href={`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(subUrl)}&name=${encodeURIComponent('碩士班考試日程')}`} target="_blank" rel="noopener" onClick={subbedNow}>Outlook</a></div>
        {msg?.at === 'sub' && <p class="meta" role="status">{msg.text}</p>}
        {gNote && <p class="meta" role="status">Google 日曆不會帶入提醒，請在該日曆設定預設通知。</p>}
        <p class="meta">截止前 3 天、考試前 2 天提醒，資料更正會自動更新。訂閱網址含你選的系所；清單改了要重新訂閱。</p>
        <p class="meta" style="margin-bottom:0">不想讓清單離開這個瀏覽器：<button type="button" class="linkbtn" onClick={download}>下載一次性的 .ics 檔</button>（不會自動更新）</p></div>}
      <div class="tools take-print"><button class="btn" onClick={printSheet}>列印考程表</button></div>
    </section>}
    <nav class="jump pj" aria-label="本頁內容">{openK.map(k => <a href={`#${k}`} aria-current={inView === k ? 'true' : undefined}>{LABEL[k]}</a>)}</nav>
    {own && justDone && <p class="cheer" role="status">「{justDone}」完成了。{nextTask ? '' : '清單上的步驟都完成了，祝考試順利。'}</p>}
    {todo.length > 0 && <ul class="todo" aria-label="要處理的事">{todo}</ul>}
    <div class="planx">
      <div class="a-list">
        <h2>清單</h2>
        <ul class="mine">{raw.map(p => <li>
          <a class="link" href={`/p/${p.k}`} style="color:inherit;text-decoration:none">{p.s} {p.p}</a>
          {!shared && <button class="btn" onClick={() => toggleWithToast(sampleKeys, p.k, `${p.s} ${p.p}`)} aria-label={`將 ${p.s} ${p.p} 移出清單`}>移除</button>}
          {!shared && p.ws?.length > 1 && <label class="site-pick">筆試考區
            <select aria-label={`${p.s} ${p.p} 筆試考區`} value={sites[p.k] || ''} onChange={e => writeSite(p.k, (e.target as HTMLSelectElement).value)}>
              <option value="">還沒決定（先以{p.ws[0].city}計算）</option>
              {p.ws.map(w => <option value={w.city}>{w.city}{p.wl === 'unclear' ? '' : '（報名時選定）'}</option>)}</select></label>}</li>)}</ul>
      </div>
      <div class="a-main">
        {openK.map(k => <Fragment key={k}>{S[k]}</Fragment>)}
        {foldK.length > 0 && <p class="fold-h meta">已過去</p>}
        {foldK.map(k => <details key={k} class="fold-d"><summary><b>{LABEL[k]}</b><span class="meta">{FOLD[k as FoldKey]}</span></summary>{S[k]}</details>)}
      </div>
    </div>
    {own && <ExamCard ps={ps} bl={bl} days={days} cards={cards} />}
    <PrintSheet tasks={tasks} ps={ps} sess={sess} title={shared ? (shared.sample ? '撞期範例' : '分享的清單') : '我的清單'} printed={`${today.getFullYear()}/${today.getMonth() + 1}/${today.getDate()}`} />
  </main>;
}

/** The printed 應試卡: each exam day, where to be and what is sat, with the room and ticket number the visitor typed in. */
function ExamCard({ ps, bl, days, cards }: { ps: Program[]; bl: ReturnType<typeof blocks>; days: string[]; cards: Record<string, Card> }) {
  const byId = Object.fromEntries(ps.map(p => [p.id, p]));
  return <section class="pcard" aria-hidden="true">
    <div class="ps-h"><b>應試卡</b><span>116 學年度碩士班筆試</span></div>
    {days.map(d => { const D0 = new Date(d + 'T00:00:00'); const ids = [...new Set(bl.filter(b => b.d === d).map(b => b.id))];
      return <div class="pc-day"><h3>{md(D0)}（{WK[D0.getDay()]}）</h3>
        {ids.map(id => { const p = byId[id], c = cards[p.k] || {}, bs = bl.filter(b => b.d === d && b.id === id);
          return <div class="pc-p"><div><b>{p.s}</b> {p.p}</div>
            <div class="pc-w">考區：{siteText(p)}　試場：{c.room || '＿＿＿＿＿＿'}　准考證號：{c.no || '＿＿＿＿＿＿'}</div>
            <ul>{bs.map(b => <li>{b.u ? '各科時段尚未公告' : `${b.ta}–${b.tb}　${b.sj}`}</li>)}</ul></div>; })}</div>; })}
    <p class="ps-foot">帶准考證與身分證件。入場、遲到與可攜帶物品的規定以各校簡章與准考證為準。試場以學校公告為準。</p>
  </section>;
}

/**
 * The printed exam schedule: an answer-sheet strip of the season with only this list's dates marked,
 * then every step in date order with a bubble to fill in by hand. Screen-hidden; shown by @media print.
 */
function PrintSheet({ tasks, ps, sess, title, printed }: { tasks: Task[]; ps: Program[]; sess: Record<number, Session[]>; title: string; printed: string }) {
  const byKey = Object.fromEntries(ps.map(p => [p.k, p]));
  // One mark per day, the strongest wins: exam fill > cutoff ring > light fill. Deadlines mark their last day;
  // a long window (e.g. printing the admission ticket over weeks) marks only its first day.
  const order = ['l1', 'rg', 'l3'], cls = { exam: 'l3', deadline: 'rg', result: 'l1' } as const;
  const mark: Record<string, string> = {};
  const put = (d: Date, c: string) => { const k = ymd(d); if (order.indexOf(c) > order.indexOf(mark[k] ?? '')) mark[k] = c; };
  for (const t of tasks) {
    if (t.kind === 'deadline' || daysBetween(t.d[0], t.d[1]) > 3) { put(t.kind === 'deadline' ? t.d[1] : t.d[0], cls[t.kind]); continue; }
    for (let d = new Date(t.d[0]); d <= t.d[1]; d.setDate(d.getDate() + 1)) put(d, cls[t.kind]);
  }
  const days: Date[] = []; for (let d = new Date(SEASON_START); d <= SEASON_END; d.setDate(d.getDate() + 1)) days.push(new Date(d));
  const lead = SEASON_START.getDay(), weeks = Math.ceil((lead + days.length) / 7);
  const detail = (t: Task) => {
    const [k, step] = t.id.split('|'), p = byKey[k];
    if (p && step === 'we') {
      const ss = (sess[p.id] || []).filter(x => x.a).map(x => `${x.a}–${x.b} ${x.sj}`);
      return <>{p.p}<br />{ss.length ? ss.join('；') : '各科時段尚未公告'}<br />{siteText(p)}</>;
    }
    return t.sub;
  };
  return <section class="psheet" aria-hidden="true">
    <div class="ps-h"><b>{title}</b><span>116 學年度碩士班考程　列印於 {printed}</span></div>
    <div class="bubbles ps-b" style={{ '--w': weeks }}>
      <span />{Array.from({ length: weeks }, (_, w) => { for (let r = 0; r < 7; r++) { const i = w * 7 + r - lead; if (i >= 0 && i < days.length && days[i].getDate() === 1) return <span class="bm on">{days[i].getMonth() + 1} 月</span>; } return <span class="bm" />; })}
      {Array.from({ length: 7 }, (_, r) => <><span class="bw">{WK[r]}</span>{Array.from({ length: weeks }, (_, w) => {
        const i = w * 7 + r - lead; if (i < 0 || i >= days.length) return <span />;
        return <i class={`b ${mark[ymd(days[i])] || ''}`} />;
      })}</>)}
    </div>
    <p class="ps-key"><i class="b l3" />筆試、口試<i class="b rg" />報名相關截止<i class="b l1" />准考證、試場公告、放榜</p>
    <table class="ps-t"><thead><tr><th>完成</th><th>日期</th><th>學校</th><th>事項</th><th>說明</th></tr></thead>
      <tbody>{tasks.map(t => { const one = +t.d[0] === +t.d[1];
        return <tr class={t.kind}><td><i class="b" /></td><td class="n">{one ? md(t.d[0]) : `${md(t.d[0])}–${md(t.d[1])}`}（{WK[t.d[one ? 0 : 1].getDay()]}）{dueTime(t) && <><br />{dueTime(t)} 截止</>}</td><td>{t.who}</td><td>{t.title}</td><td>{detail(t)}</td></tr>; })}</tbody></table>
    <p class="ps-foot">考試當天請帶准考證與身分證件，其餘規定以各校簡章為準。資料來源：grad-admission-116.pages.dev（非官方整理）</p>
  </section>;
}
