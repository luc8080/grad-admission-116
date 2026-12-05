import { describe, expect, it } from 'vitest';
import { loadData } from '../src/lib/load';
import { buildIcs } from '../src/lib/ics';

const data = loadData();
const keys = data.P.filter(p => ['ntu', 'ntunhs'].includes(p.c)).map(p => p.k);
const ics = buildIcs(data, [...keys, 'bogus'], new Date('2026-12-04T00:00:00Z'));
const lines = ics.split('\r\n');

describe('buildIcs', () => {
  it('is a valid calendar envelope with CRLF line endings', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-2)).toBe('END:VCALENDAR');
    expect(ics.endsWith('\r\n')).toBe(true);
  });
  it('folds every line to at most 75 octets', () => {
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
  it('creates one registration deadline per school and ignores unknown keys', () => {
    expect(ics.match(/SUMMARY:【報名截止】/g)).toHaveLength(2);
  });
  it('uses all-day events with an exclusive end date', () => {
    const i = lines.findIndex(l => l.startsWith('SUMMARY:【筆試】台大 心理學系碩士班臨床'));
    const block = lines.slice(i - 3, i);
    expect(block).toContain('DTSTART;VALUE=DATE:20270130');
    expect(block).toContain('DTEND;VALUE=DATE:20270131');
  });
  it('keeps UIDs stable across builds', () => {
    const again = buildIcs(data, keys, new Date('2027-01-01T00:00:00Z'));
    const uids = (s: string) => s.match(/^UID:.*$/gm);
    expect(uids(again)).toEqual(uids(ics));
  });
  it('adds the admission-ticket date once per school', () => {
    const n = (ics.match(/SUMMARY:【准考證】台大/g) || []).length;
    expect(n).toBe(data.M.filter(m => m.c === 'ntu' && m.ev === 'admission_ticket').length);
  });
});
