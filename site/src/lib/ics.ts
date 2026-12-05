// iCalendar builder shared by the site (copy .ics) and functions/ics.ts (subscription URL).
import { type Data, type Session, letterHint, msWhen, siteText } from './model';
import { enrolmentFor } from './offers';

export function buildIcs(data: Pick<Data, 'P' | 'D' | 'T' | 'verified'> & Partial<Pick<Data, 'M' | 'L'>>, keys: string[], now = new Date()): string {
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
  const seen = new Set();
  const ev = (uidKey: string, summary: string, value: string, desc: string, alarmDays: number) => {
    const ds = ymd(value || '');
    if (!ds.length || seen.has(uidKey)) return;
    seen.add(uidKey);
    L.push('BEGIN:VEVENT', `UID:${hash(uidKey)}-${ds[0]}@grad-admission-116`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ds[0]}`, `DTEND;VALUE=DATE:${next(ds[ds.length - 1])}`,
      `SUMMARY:${esc(summary)}`, `DESCRIPTION:${esc(desc + '\n\n' + note)}`, 'TRANSP:TRANSPARENT');
    if (alarmDays) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(summary)}`, `TRIGGER:-P${alarmDays}D`, 'END:VALARM');
    L.push('END:VEVENT');
  };
  for (const p of ps) {
    const r = reg[p.c];
    for (const [i, m] of (data.M || []).filter(m => m.c === p.c && (m.ev === 'admission_ticket' || m.ev === 'exam_room_notice')).entries())
      ev(`${m.ev}|${p.c}|${i}`, `【${m.ev === 'admission_ticket' ? '准考證' : '試場公告'}】${p.s} 碩士班`, msWhen(m), m.n, 0);
    // Payment and document cutoffs can fall on other days than registration (even before it), so each gets its own event.
    for (const [i, d] of data.D.filter(d => d.c === p.c && d.ev !== 'registration').entries()) {
      const what = d.ev === 'payment' ? '繳費截止' : '資料上傳／寄件截止';
      ev(`${d.ev}|${p.c}|${i}`, `【${what}】${p.s} 碩士班 ${(d.en.match(/\d\d:\d\d/) || [''])[0]}`.trim(), d.en, `${what}：${d.st ? `${d.st} – ` : ''}${d.en}${d.n ? `\n${d.n}` : ''}`, 3);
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
      ev(`rec|${p.k}`, `【推薦信截止】${p.s} ${p.p} ${(l.due.match(/\d\d:\d\d/) || [''])[0]}`.trim(), l.due, `${letterHint(l)}\n推薦人需要時間撰寫，請至少提前 3 週請託。`, 3);
      L.splice(L.lastIndexOf('END:VEVENT'), 0, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${p.s} 推薦信 3 週後截止：記得請推薦人`)}`, 'TRIGGER:-P21D', 'END:VALARM');
    }
    // The enrolment step that follows this program's results (one event per school step, however many groups lead to it).
    const en = enrolmentFor(p, data.M || []);
    if (en) ev(`en|${p.c}|${en.en || en.st}`, `【報到截止（若錄取）】${p.s} ${(en.en.match(/\d\d:\d\d/) || [''])[0]}`.trim(), en.en || en.st, `${en.n}${en.st && en.en ? `\n期間：${en.st} – ${en.en}` : ''}\n報到期限依放榜日對應簡章的報到梯次，實際以錄取通知為準。`, 2);
  }
  // Each published subject as a timed event (Taiwan has no DST: local = UTC+8). A paper shared by several groups of one
  // school is one event naming them all. The first paper of each exam day carries a reminder 1 hour before.
  const utc = (d: string, t: string) => { const [h, m] = t.split(':').map(Number); return new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), h - 8, m)).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); };
  const papers: Record<string, { c: string; s: string; t: Session; groups: string[]; site: string }> = {};
  for (const p of ps) for (const t of sess[p.id] || []) {
    if (!/^\d\d:\d\d$/.test(t.a) || !/^\d\d:\d\d$/.test(t.b)) continue;
    const o = (papers[`${p.c}|${t.d}|${t.a}|${t.b}|${t.sj.replace(/\s+/g, '')}`] ||= { c: p.c, s: p.s, t, groups: [], site: siteText(p) });
    if (!o.groups.includes(p.p)) o.groups.push(p.p);
  }
  const firstOfDay = new Set<string>();
  for (const [k, o] of Object.entries(papers).sort(([, x], [, y]) => (x.t.d + x.t.a).localeCompare(y.t.d + y.t.a))) {
    const day = `${o.c}|${o.t.d}`, first = !firstOfDay.has(day); firstOfDay.add(day);
    L.push('BEGIN:VEVENT', `UID:${hash('ses|' + k)}-${o.t.d.replace(/-/g, '')}@grad-admission-116`, `DTSTAMP:${stamp}`,
      `DTSTART:${utc(o.t.d, o.t.a)}`, `DTEND:${utc(o.t.d, o.t.b)}`, `SUMMARY:${esc(`${o.s} ${o.t.sj}`)}`,
      `LOCATION:${esc(o.site)}`, `DESCRIPTION:${esc(`${o.groups.length > 1 ? '共同科目：' : ''}${o.groups.join('、')}\n實際試場以准考證與試場公告為準。\n\n${note}`)}`);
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
