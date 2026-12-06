// iCalendar builder shared by the site (copy .ics) and functions/ics.ts (subscription URL).
import { type Data, type Milestone, type Program, type Session, type WStep, SHARED_OK, dLabel, isConditional, letterHint, letterTitle, msWhen, siteText, ticketDesc, ticketWin, isQuery, roomFor } from './model';
import { enrolmentsFor } from './offers';
import type { Status } from './store';
import { waitFor } from './waitlist';

/** Marked results for which a 備取 registration no longer applies (out of the running, or already admitted). */
const NO_WAIT: Status[] = ['out1', 'out', 'declined', 'admit', 'enrolled'];

export function buildIcs(data: Pick<Data, 'P' | 'D' | 'T' | 'verified'> & Partial<Pick<Data, 'M' | 'L' | 'C' | 'W' | 'TW'>>, keys: string[], now = new Date(), status: Record<string, Status> = {}): string {
  const byKey = Object.fromEntries(data.P.map(p => [p.k, p]));
  const ps = [...new Set(keys)].map(k => byKey[k]).filter(Boolean);
  const reg: Record<string, Data['D'][number]> = {};
  for (const d of data.D) if (d.ev === 'registration') reg[d.c] = d;
  const sess: Record<number, Session[]> = {};
  for (const t of data.T) (sess[t.id] ||= []).push(t);
  const ymd = (s: string) => (s.match(/\d{4}-\d\d-\d\d/g) || []).map(x => x.replace(/-/g, ''));
  const next = (d: string) => { const x = new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8) + 1)); return x.toISOString().slice(0, 10).replace(/-/g, ''); };
  const esc = (s: string) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const hash = (s: string) => { let h = 5381; for (const c of s) h = (h * 33 + c.codePointAt(0)!) >>> 0; return h.toString(36); };
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const note = `資料整理自各校 116 學年度碩士班招生簡章（核對日期 ${data.verified}）。本行事曆非官方資料，實際日期以各校最新公告為準。`;
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//grad-admission-116//psych//ZH-TW', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH', 'X-WR-CALNAME:碩士班考試日程', 'X-WR-TIMEZONE:Asia/Taipei', 'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
    'X-PUBLISHED-TTL:PT12H'];
  // Taiwan wall-clock (UTC+8, no DST) → UTC basic format, so calendars abroad show the right instant.
  const utc = (d: string, t: string, addMin = 0) => { const [h, m] = t.split(':').map(Number); return new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), h - 8, m + addMin)).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); };
  const seen = new Set();
  // UIDs come from what the event is (school, program, step), never from its date or time, so a corrected date updates
  // the same calendar entry instead of adding another.
  // `start`: the time is when something opens (准考證 09:00 起); otherwise it is a cutoff.
  const ev = (uidKey: string, summary: string, value: string, desc: string, alarmDays: number, start = false) => {
    const ds = ymd(value || '');
    if (!ds.length || seen.has(uidKey)) return;
    seen.add(uidKey);
    // A single dated value with a stated time: a 30-minute event ending at a cutoff, or starting when something opens.
    const at = ds.length === 1 ? /(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)/.exec(value) : null;
    const when = at ? (start ? [`DTSTART:${utc(at[1], at[2])}`, `DTEND:${utc(at[1], at[2], 30)}`] : [`DTSTART:${utc(at[1], at[2], -30)}`, `DTEND:${utc(at[1], at[2])}`])
      : [`DTSTART;VALUE=DATE:${ds[0]}`, `DTEND;VALUE=DATE:${next(ds[ds.length - 1])}`];
    L.push('BEGIN:VEVENT', `UID:${hash(uidKey)}@grad-admission-116`, `DTSTAMP:${stamp}`, ...when,
      `SUMMARY:${esc(summary)}`, `DESCRIPTION:${esc(desc + '\n\n' + note)}`, 'TRANSP:TRANSPARENT');
    if (alarmDays) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(summary)}`, `TRIGGER:-P${alarmDays}D`, 'END:VALARM');
    L.push('END:VEVENT');
  };
  // Rows are identified by what they say, not by their place in the file or their dates: the note without digits.
  const idOf = (() => { const used: Record<string, number> = {}; const memo = new Map<object, string>();
    return (row: object, base: string, n: string) => { if (memo.has(row)) return memo.get(row)!;
      const k0 = `${base}|${n.replace(/[\d\s:：/／~～–\-.]/g, '')}`; const c = used[k0] = (used[k0] ?? 0) + 1;
      const k = c > 1 ? `${k0}#${c}` : k0; memo.set(row, k); return k; }; })();
  // 備取 registration (specs/waitlist-enrolment.md): one event per school step, unless the group's marked result rules it out.
  // When it closes at the same moment as a 正取 enrolment cutoff (中原 3/24 17:00), the two share the enrolment event.
  // A shared enrolment event carries the 備取 text only when every selected group it belongs to has a 備取 step closing at
  // that moment (a group marked 正取 keeps the plain event); a group's own 備取 event is skipped only when one of its own
  // enrolment events carries it.
  const waitsOf = new Map<string, WStep[]>(), ensOf = new Map<string, Milestone[]>(), owners = new Map<object, string[]>();
  for (const p of ps) {
    waitsOf.set(p.k, NO_WAIT.includes(status[p.k]) ? [] : waitFor(p, data.W).reg);
    ensOf.set(p.k, enrolmentsFor(p, data.M || []));
    for (const en of ensOf.get(p.k)!) owners.set(en, [...(owners.get(en) || []), p.k]);
  }
  const mergeAt = new Map<object, WStep>();
  for (const [en, ks] of owners) {
    const m = en as Milestone;
    const ws = ks.map(k => waitsOf.get(k)!.find(w => !!m.en && w.en === m.en));
    if (ws.every(Boolean)) mergeAt.set(en, ws[0]!);
  }
  const mergedFor = (p: Program, w: WStep) => ensOf.get(p.k)!.some(en => mergeAt.has(en) && en.en === w.en);
  const hhmm = (v: string) => (v.match(/\d\d:\d\d/) || [''])[0];
  for (const p of ps) {
    const r = reg[p.c];
    for (const m of (data.M || []).filter(m => m.c === p.c && (m.ev === 'admission_ticket' || m.ev === 'exam_room_notice') && roomFor(m, ps.filter(q => q.c === p.c))))
      ev(idOf(m, `${m.ev}|${p.c}`, m.n), `【${m.ev === 'admission_ticket' ? (isQuery(ticketWin(data.TW, m)) ? '查詢應考號碼' : '准考證') : '試場公告'}】${p.s} 碩士班`, msWhen(m),
        m.ev === 'admission_ticket' ? ticketDesc(m, ps.filter(q => q.c === p.c), data.TW?.[p.c]) : m.n, 0, true);
    // Payment and document cutoffs can fall on other days than registration (even before it), so each gets its own event.
    for (const d of data.D.filter(d => d.c === p.c && d.ev !== 'registration')) {
      const what = d.ev === 'payment' ? dLabel(d) : '資料上傳／寄件截止';
      ev(idOf(d, `${d.ev}|${p.c}`, d.n), `【${what}】${p.s} 碩士班 ${(d.en.match(/\d\d:\d\d/) || [''])[0]}`.trim(), d.en, `${what}：${d.st ? `${d.st} – ` : ''}${d.en}${d.n ? `\n${d.n}` : ''}`, 3);
    }
    if (r) ev(`reg|${p.c}`, `【報名截止】${p.s} 碩士班 ${(r.en.match(/\d\d:\d\d/) || [''])[0]}`.trim(), r.en, `網路報名：${r.st} – ${r.en}\n${r.n}`, 3);
    const times = (sess[p.id] || []).map(t => t.a ? `${t.d} ${t.a}–${t.b} ${t.sj}` : `${t.d} 各科時段尚未公告`).join('\n');
    const head = `${p.sf} ${p.p}\n一般生名額 ${p.q || '未載明'}`;
    ev(`we|${p.k}`, `【筆試】${p.s} ${p.p}`, p.we, `${head}\n${times}\n\n${p.n}`, 2);
    ev(`wr|${p.k}`, `【初試放榜】${p.s} ${p.p}`, p.wr, head, 0);
    ev(`iv|${p.k}`, `【口試】${p.s} ${p.p}`, p.iv, `${head}\n\n${p.n}`, 2);
    ev(`fr|${p.k}`, `【放榜】${p.s} ${p.p}`, p.fr, head, 0);
    // Letters: remind 3 weeks ahead (time to ask the recommenders) and again 3 days ahead.
    const l = data.L?.[p.k];
    if (l?.due && !seen.has(`rec|${p.k}`)) {
      ev(`rec|${p.k}`, `【${letterTitle(l)}】${p.s} ${p.p} ${(l.due.match(/\d\d:\d\d/) || [''])[0]}`.trim(), l.due, `${letterHint(l)}\n推薦人需要時間撰寫，請至少提前 3 週請託。`, 3);
      L.splice(L.lastIndexOf('END:VEVENT'), 0, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${p.s} 3 週後${letterTitle(l)}：記得請推薦人`)}`, 'TRIGGER:-P21D', 'END:VALARM');
    }
    const nth: Record<string, number> = {};
    for (const x of data.C?.filter(x => x.k === p.k && !isConditional(x)) || []) {
      const v = x.kind === 'action' ? (x.en || x.st) : (x.st || x.en);
      const n = nth[x.step] = (nth[x.step] ?? 0) + 1;
      ev(`cs|${p.k}|${x.step}${n > 1 ? `#${n}` : ''}`, `【${x.step}】${p.s} ${p.p}`, v, `${x.who !== '全部考生' ? `適用：${x.who}\n` : ''}${x.st && x.en ? `期間：${x.st} – ${x.en}` : ''}`, x.kind === 'action' ? 3 : 0, x.kind === 'check');
    }
    // The enrolment steps that follow this program's results (one event per school step, however many groups lead to it).
    for (const en of enrolmentsFor(p, data.M || [])) {
      const w = mergeAt.get(en);
      const desc = `${en.n}${en.st && en.en ? `\n期間：${en.st} – ${en.en}` : ''}\n報到期限依放榜日對應簡章的報到梯次，實際以錄取通知為準。`;
      if (w) ev(idOf(en, `en|${p.c}`, en.n), `【報到／備取登記（若錄取或備取）】${p.s} ${hhmm(en.en)}`.trim(), en.en, `正取：${desc}\n\n備取：${w.step}${w.st ? `\n期間：${w.st} – ${w.en}` : ''}${w.how ? `\n${w.how}` : ''}${w.n ? `\n${w.n}` : ''}`, 2);
      else ev(idOf(en, `en|${p.c}`, en.n), `【報到（若錄取）】${p.s} ${en.n.replace(/（.*$/, '')} ${hhmm(en.en)}`.trim(), en.en || en.st, desc, 2, !en.en);
    }
    for (const w of waitsOf.get(p.k)!) if (!mergedFor(p, w)) ev(idOf(w, `wait|${p.c}|${w.k}|${w.batch}`, w.step), `【備取登記（若備取）】${p.s} ${w.step} ${hhmm(w.en)}`.trim(), w.en,
      `${w.step}${w.st ? `\n期間：${w.st} – ${w.en}` : ''}${w.how ? `\n${w.how}` : ''}${w.n ? `\n${w.n}` : ''}\n只在備取時需要辦理，實際以簡章與學校公告為準。`, 2);
  }
  // Each published subject as a timed event, one per group: two groups of one school with the same subject at the same
  // time are separate sittings (台大: only the room you sat in counts). Placeholder ranges from brochures that have not
  // published a timetable stay in the all-day exam event and get no subject reminder.
  const papers: Record<string, { c: string; s: string; t: Session; groups: string[]; site: string }> = {};
  for (const p of ps) for (const t of sess[p.id] || []) {
    if (!/^\d\d:\d\d$/.test(t.a) || !/^\d\d:\d\d$/.test(t.b) || /未載|未公告/.test(t.sj)) continue;
    // Schools whose brochure lets one sitting count for several groups (SHARED_OK) get one event naming them all.
    const sharedKey = SHARED_OK[p.c] ? `${p.c}|${t.d}|${t.a}|${t.b}|${t.sj.replace(/\s+/g, '')}` : '';
    if (sharedKey && papers[sharedKey]) { papers[sharedKey].groups.push(p.p); continue; }
    let k = sharedKey || `${p.k}|${t.sj.replace(/\s+/g, '')}`;
    for (let n = 2; papers[k]; n++) k = `${p.k}|${t.sj.replace(/\s+/g, '')}#${n}`; // the same subject twice in one program
    papers[k] = { c: p.c, s: p.s, t, groups: [p.p], site: siteText(p) };
  }
  const firstOfDay = new Set<string>();
  for (const [k, o] of Object.entries(papers).sort(([, x], [, y]) => (x.t.d + x.t.a).localeCompare(y.t.d + y.t.a))) {
    const day = `${o.c}|${o.t.d}`, first = !firstOfDay.has(day); firstOfDay.add(day);
    L.push('BEGIN:VEVENT', `UID:${hash('ses|' + k)}@grad-admission-116`, `DTSTAMP:${stamp}`,
      `DTSTART:${utc(o.t.d, o.t.a)}`, `DTEND:${utc(o.t.d, o.t.b)}`, `SUMMARY:${esc(`${o.s} ${o.t.sj}`)}`,
      `LOCATION:${esc(o.site)}`, `DESCRIPTION:${esc(`${o.groups.length > 1 ? '同一場考試，依簡章可同時採計：' : ''}${o.groups.join('、')}\n實際試場以准考證與試場公告為準。\n\n${note}`)}`);
    if (first) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${o.s} ${o.t.a} ${o.t.sj}`)}`, 'TRIGGER:-PT1H', 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  const enc = new TextEncoder();
  const fold = (line: string) => {
    const out = []; let cur = '', n = 0;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (n + b > 74) { out.push(cur); cur = ' ' + ch; n = 1 + b; } else { cur += ch; n += b; }
    }
    out.push(cur);
    return out.join('\r\n');
  };
  return L.map(fold).join('\r\n') + '\r\n';
}
