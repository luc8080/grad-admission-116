import { describe, expect, it } from 'vitest';
import { loadData } from '../src/lib/load';
import { endsAt, nextOf, tasksOf } from '../src/lib/progress';
import { ticketEnd, upcomingEvents } from '../src/lib/model';
import { buildIcs } from '../src/lib/ics';

const data = loadData();
const pick = (c: string, has = '') => data.P.find(p => p.c === c && p.p.includes(has))!;
const ticketOf = (ps: ReturnType<typeof pick>[]) => tasksOf(data, ps).find(t => t.id.startsWith(`${ps[0].c}|admission_ticket`))!;
const tw = (c: string) => data.M.find(m => m.c === c && m.ev === 'admission_ticket')!;

describe('admission ticket window', () => {
  const ntu = pick('ntu', '甲組'); // opens 1/13, written exam 1/30

  it('TICKET-01 臺大 on 1/20 is still open and can be the next step', () => {
    const t = ticketOf([ntu]);
    const now = new Date(2027, 0, 20, 9);
    expect(endsAt(t)).toBeGreaterThanOrEqual(+now);
    expect(t.hint).toContain('考試前印好');
    const ahead = tasksOf(data, [ntu]).filter(x => endsAt(x) >= +now);
    expect(nextOf(ahead, now, () => false)?.id).toBe(t.id);
  });
  it('TICKET-02 臺大 expires at 1/30 00:00, the written-exam day', () => {
    const t = ticketOf([ntu]);
    expect(endsAt(t)).toBeLessThan(+new Date(2027, 0, 30));
    expect(endsAt(t)).toBeGreaterThanOrEqual(+new Date(2027, 0, 29, 23, 59));
  });
  it('TICKET-03 屏大 states 2/1 17:00 but sits on 2/1: the step ends at 2/1 00:00, not 23:59', () => {
    const r = ticketEnd(tw('nptu'), [pick('nptu', '諮商')]);
    expect(r.stated).toBe(false);
    expect(+r.last).toBe(+new Date(2027, 1, 1) - 1000);
  });
  it('TICKET-03 a stated end before the exam counts to the minute', () => {
    const r = ticketEnd({ st: '2027-01-11 09:00', en: '2027-01-25 17:00' }, [{ we: '2027-02-01', iv: '無' }]);
    expect(r.stated).toBe(true);
    expect(+r.last).toBe(+new Date(2027, 0, 25, 17, 0));
  });
  it('TICKET-04 師大 prints until 3/7 but the exam is 1/26: the step ends before 1/26', () => {
    const r = ticketEnd(tw('ntnu'), [pick('ntnu', '教育心理學組')]);
    expect(r.stated).toBe(false);
    expect(+r.last).toBe(+new Date(2027, 0, 26) - 1000);
  });
  it('TICKET-05 a school with interviews only uses the interview day (中央 3/5)', () => {
    const r = ticketEnd(tw('ncu'), [pick('ncu')]);
    expect(+r.last).toBe(+new Date(2027, 2, 5) - 1000);
  });
  it('TICKET-06 without any exam date the step ends the day it opens', () => {
    const r = ticketEnd({ st: '2027-01-15 09:00', en: '' }, [{ we: '無', iv: '無' }]);
    expect(+r.last).toBe(+new Date(2027, 0, 15, 23, 59, 59));
  });
  it('TICKET-07 two groups of one school take the earliest exam (慈濟 3/5 and 3/6)', () => {
    const r = ticketEnd(tw('tcu'), [pick('tcu', '臨床'), pick('tcu', '諮商')]);
    expect(+r.last).toBe(+new Date(2027, 2, 5) - 1000);
  });
  it('TICKET-08 the home page still lists 臺大 tickets after they open', () => {
    const ev = upcomingEvents(data, new Date(2027, 0, 20, 9));
    expect(ev.some(e => e.c === 'ntu' && e.label === '列印准考證')).toBe(true);
  });
  it('TICKET-09 the calendar says to print before the exam and keeps its UID', () => {
    const ics = buildIcs(data, [ntu.k], new Date('2026-12-04T00:00:00Z'));
    const block = ics.split('BEGIN:VEVENT').find(b => b.includes('【准考證】'))!;
    expect(block.replace(/\r\n /g, '')).toContain('考試前印好');
    expect(block).toMatch(/UID:[0-9a-z]+@grad-admission-116/);
  });
  it('TICKET-10 every ticket row in schedule.csv has a verified window with the same dates', () => {
    for (const m of data.M.filter(m => m.ev === 'admission_ticket'))
      expect(data.TW?.[m.c]?.some(t => t.st === m.st && t.en === m.en), m.c).toBe(true);
  });
});

describe('exam-room notices only for groups with a written exam', () => {
  const iv = pick('ncku', '心理學系碩士班甲組'), we = pick('ncku', '行為醫學');
  const room = (ps: ReturnType<typeof pick>[]) => ({
    task: tasksOf(data, ps).some(t => t.id.startsWith('ncku|exam_room_notice')),
    home: upcomingEvents(data, new Date('2027-01-05T10:00:00+08:00'), new Set(ps.map(p => p.k))).some(e => e.c === 'ncku' && e.label === '試場公告'),
    ics: buildIcs(data, ps.map(p => p.k), new Date('2026-12-06T10:00:00+08:00')).includes('【試場公告】成大'),
  });
  it('TICKET-11 成大 心理系甲組 alone (no written exam) has no 試場公告 anywhere; adding 行為醫學所 brings it', () => {
    expect(iv.we).toBe('無');
    expect(room([iv])).toEqual({ task: false, home: false, ics: false });
    expect(room([iv, we])).toEqual({ task: true, home: true, ics: true });
  });
});
