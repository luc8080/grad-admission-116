import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadData } from '../src/lib/load';
import { tasksOf } from '../src/lib/progress';
import { upcomingEvents } from '../src/lib/model';
import { buildIcs } from '../src/lib/ics';

const data = loadData();
const pick = (c: string) => data.P.find(p => p.c === c)!;
const ticket = (c: string) => tasksOf(data, [pick(c)]).find(t => t.id.startsWith(`${c}|admission_ticket`))!;

describe('schools with only a number to look up', () => {
  it('QUERY-01 輔大 says 查詢應考號碼 under the same tick id', () => {
    const t = ticket('fju');
    expect(t.title).toBe('查詢應考號碼');
    expect(t.id).toBe('fju|admission_ticket|0');
    expect(tasksOf(data, [pick('fju')]).some(x => x.title === '列印准考證')).toBe(false);
  });
  it('QUERY-02 淡江 asks to look it up before the exam and bring ID', () => {
    const t = ticket('tku');
    expect(t.hint).toContain('考前查好');
    expect(t.hint).toContain('身分證件');
    expect(t.hint).not.toContain('印好');
  });
  it('QUERY-03 臺大 still prints its ticket', () => {
    expect(ticket('ntu').title).toBe('列印准考證');
    expect(ticket('ntu').hint).toContain('考試前印好');
  });
  it('QUERY-04 the home page lists 輔大 as 查詢應考號碼 on 2/5', () => {
    const ev = upcomingEvents(data, new Date(2027, 1, 5, 9));
    expect(ev.some(e => e.c === 'fju' && e.label === '查詢應考號碼')).toBe(true);
    expect(ev.some(e => e.c === 'fju' && e.label === '列印准考證')).toBe(false);
  });
  it('QUERY-05 the calendar titles 輔大 查詢應考號碼 and keeps its UID', () => {
    const ics = buildIcs(data, [pick('fju').k], new Date('2026-12-04T00:00:00Z')).replace(/\r\n /g, '');
    const block = ics.split('BEGIN:VEVENT').find(b => b.includes('【查詢應考號碼】輔大 碩士班'))!;
    expect(block).toBeTruthy();
    // UID key unchanged: admission_ticket|fju with the note, as before this change (ICS-04).
    expect(block).toContain('UID:tojuum@grad-admission-116'); // same as before this change
    expect(ics).not.toContain('【准考證】輔大');
  });
  it('QUERY-07 form is print or query on every row', () => {
    for (const ws of Object.values(data.TW || {})) for (const w of ws) expect(['print', 'query']).toContain(w.form);
    const csv = readFileSync(new URL('../../data/ticket_windows.csv', import.meta.url), 'utf8');
    expect(csv.split('\n')[0]).toContain(',form,');
  });
});
