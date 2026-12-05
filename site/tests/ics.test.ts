import { describe, expect, it } from 'vitest';
import { loadData } from '../src/lib/load';
import { buildIcs } from '../src/lib/ics';

const data = loadData();
const keys = data.P.filter(p => ['ntu', 'ntunhs'].includes(p.c)).map(p => p.k);
const ics = buildIcs(data, [...keys, 'bogus'], new Date('2026-12-04T00:00:00Z'));
const lines = ics.split('\r\n');

describe('buildIcs', () => {
  it('ICS-01 is a valid calendar envelope with CRLF line endings', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-2)).toBe('END:VCALENDAR');
    expect(ics.endsWith('\r\n')).toBe(true);
  });
  it('ICS-01 folds every line to at most 75 octets', () => {
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
  it('ICS-02 creates one registration deadline per school and ignores unknown keys', () => {
    expect(ics.match(/SUMMARY:【報名截止】/g)).toHaveLength(2);
  });
  it('ICS-03 uses all-day events with an exclusive end date', () => {
    const i = lines.findIndex(l => l.startsWith('SUMMARY:【筆試】台大 心理學系碩士班臨床'));
    const block = lines.slice(i - 3, i);
    expect(block).toContain('DTSTART;VALUE=DATE:20270130');
    expect(block).toContain('DTEND;VALUE=DATE:20270131');
  });
  it('ICS-04 keeps UIDs stable across builds', () => {
    const again = buildIcs(data, keys, new Date('2027-01-01T00:00:00Z'));
    const uids = (s: string) => s.match(/^UID:.*$/gm);
    expect(uids(again)).toEqual(uids(ics));
  });
  it('ICS-02 adds the admission-ticket date once per school', () => {
    const n = (ics.match(/SUMMARY:【准考證】台大/g) || []).length;
    expect(n).toBe(data.M.filter(m => m.c === 'ntu' && m.ev === 'admission_ticket').length);
  });
});

describe('payment and document cutoffs', () => {
  it('ICS-05 adds a school\'s payment cutoff even when it falls before registration closes', () => {
    const k = data.P.find(p => p.c === 'ncue')!.k;
    const cal = buildIcs(data, [k]).replace(/\r\n /g, '');
    expect(cal).toContain('【繳費截止】');
    expect(cal).toMatch(/DTSTART[;:][^\r\n]*20261228[\s\S]*?SUMMARY:【繳費截止】/);
  });
  it('ICS-05 adds document-upload cutoffs with a 3-day alarm', () => {
    const k = data.P.find(p => p.c === 'nthu')!.k;
    const cal = buildIcs(data, [k]).replace(/\r\n /g, '');
    const evs = cal.split('BEGIN:VEVENT').filter(e => e.includes('【資料上傳／寄件截止】'));
    expect(evs).toHaveLength(2); // 清大: qualification documents 12/1, then the department's own upload 12/11
    const ev = evs.find(e => /DTSTART[;:][^\r\n]*20261211/.test(e))!;
    expect(ev).toContain('TRIGGER:-P3D');
  });
});

describe('timed exam papers', () => {
  const ntu = data.P.filter(p => p.c === 'ntu');
  const cal = buildIcs(data, ntu.map(p => p.k)).replace(/\r\n /g, '');
  const evs = cal.split('BEGIN:VEVENT').slice(1);
  it('ICS-06 adds each published subject at its Taiwan time, written in UTC', () => {
    const t = data.T.find(t => t.id === ntu[0].id && t.a)!;
    const [h, m] = t.a.split(':').map(Number);
    const z = `${t.d.replace(/-/g, '')}T${String(h - 8).padStart(2, '0')}${String(m).padStart(2, '0')}00Z`;
    expect(evs.some(e => e.includes(`DTSTART:${z}`) && e.includes(t.sj))).toBe(true);
  });
  it('ICS-06 keeps the same subject at the same time in two groups as two sittings', () => {
    const papers = evs.filter(e => e.includes('心理學方法') && e.includes('LOCATION:'));
    const groups = ntu.filter(p => data.T.some(t => t.id === p.id && t.sj.includes('心理學方法')));
    expect(groups.length).toBeGreaterThan(1);
    expect(papers).toHaveLength(groups.length);
    expect(cal).not.toContain('共同科目');
  });
  it('ICS-06 reminds 1 hour before the first paper of each day only', () => {
    const timed = evs.filter(e => /DTSTART:\d{8}T/.test(e) && e.includes('LOCATION:'));
    const days = new Set(timed.map(e => /DTSTART:(\d{8})/.exec(e)![1]));
    expect(timed.filter(e => e.includes('TRIGGER:-PT1H'))).toHaveLength(days.size);
  });
});

describe('enrolment cutoffs', () => {
  it('ICS-07 adds the enrolment step that follows the program\'s results', () => {
    const p = data.P.find(p => p.c === 'nthu')!;
    const cal = buildIcs(data, [p.k]).replace(/\r\n /g, '');
    const ev = cal.split('BEGIN:VEVENT').find(e => e.includes('【報到（若錄取）】清大'))!;
    expect(ev).toContain('DTSTART;VALUE=DATE:20270415');
    expect(ev).toContain('TRIGGER:-P2D');
  });
});

describe('letter cutoffs', () => {
  it('ICS-08 reminds 3 weeks and 3 days before a letter cutoff', () => {
    const p = data.P.find(p => p.c === 'nycu' && p.p.includes('神經'))!;
    const cal = buildIcs(data, [p.k]).replace(/\r\n /g, '');
    const ev = cal.split('BEGIN:VEVENT').find(e => e.includes('【推薦信截止】'))!;
    expect(ev).toContain('DTSTART:20261216T083000Z'); // 17:00 Taiwan = 09:00 UTC, a 30-minute event ending then
    expect(ev).toContain('DTEND:20261216T090000Z');
    expect(ev).toContain('TRIGGER:-P21D');
    expect(ev).toContain('TRIGGER:-P3D');
    expect(ev.split('END:VEVENT')[0]).toContain('END:VALARM');
  });
});

describe('corrections and placeholders', () => {
  it('ICS-04 keeps an event\'s UID when its date or time is corrected', () => {
    const p = data.P.find(p => p.c === 'ntnu')!;
    const uidOf = (d: typeof data) => buildIcs(d, [p.k]).replace(/\r\n /g, '').split('BEGIN:VEVENT').find(e => /SUMMARY:【報到(（若錄取）|／備取登記（若錄取或備取）)】師大/.test(e))!.match(/UID:\S+/)![0];
    const moved = { ...data, M: data.M.map(m => m.c === 'ntnu' && m.ev === 'enrollment' ? { ...m, en: '2027-03-26' } : m) };
    expect(uidOf(moved)).toBe(uidOf(data));
  });
  it('ICS-06 gives no subject event or reminder for a brochure without a timetable', () => {
    const ks = data.P.filter(p => p.c === 'utaipei').map(p => p.k);
    const cal = buildIcs(data, ks).replace(/\r\n /g, '');
    expect(cal).not.toContain('時間表未載於簡章\r\nLOCATION');
    expect(cal.split('BEGIN:VEVENT').filter(e => e.includes('LOCATION:'))).toHaveLength(0);
    expect(cal).toContain('【筆試】市北');
  });
});

describe('round-two review', () => {
  const evsOf = (ks: string[], d = data) => buildIcs(d, ks).replace(/\r\n /g, '').split('BEGIN:VEVENT').slice(1);
  it('ICS-06 writes 佛光\'s common paper once, naming every group', () => {
    const ks = data.P.filter(p => p.c === 'fgu').map(p => p.k);
    const psy = evsOf(ks).filter(e => e.includes('LOCATION:') && /SUMMARY:佛光 心理學\r/.test(e));
    expect(psy).toHaveLength(1);
    expect(psy[0]).toContain('依簡章可同時採計');
  });
  it('ICS-03 starts an opening (准考證 09:00 起) at its time rather than before it', () => {
    const k = data.P.find(p => p.c === 'ncku')!.k;
    const t = evsOf([k]).find(e => e.includes('【准考證】'))!;
    const m = data.M.find(m => m.c === 'ncku' && m.ev === 'admission_ticket')!;
    const hhmm = /(\d\d):(\d\d)/.exec(m.st || m.en);
    if (hhmm) expect(t).toContain(`DTSTART:${(m.st || m.en).slice(0, 10).replace(/-/g, '')}T${String(+hhmm[1] - 8).padStart(2, '0')}${hhmm[2]}00Z`);
  });
  it('ICS-04 keeps UIDs when rows are reordered', () => {
    const ks = data.P.filter(p => p.c === 'ncue').map(p => p.k);
    const uids = (d: typeof data) => evsOf(ks, d).map(e => `${/SUMMARY:([^\r]*)/.exec(e)![1]}=${/UID:(\S+)/.exec(e)![1]}`).sort();
    const M = [...data.M]; const i = M.findIndex(m => m.c === 'ncue' && m.en.startsWith('2027-05-05')), j = M.findIndex(m => m.c === 'ncue' && m.en.startsWith('2027-05-07'));
    [M[i], M[j]] = [M[j], M[i]];
    expect(uids({ ...data, M })).toEqual(uids(data));
  });
  it('ICS-08 words 成大\'s 3-week reminder as the candidate\'s step', () => {
    const k = data.P.find(p => p.c === 'ncku' && p.p.includes('甲組'))!.k;
    const e = evsOf([k]).find(e => e.includes('TRIGGER:-P21D'))!;
    expect(e).toContain('3 週後登錄推薦人截止');
  });
});
