import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildIcs } from '../src/lib/ics';
import { DATA_DIR, loadData, parseCsv } from '../src/lib/load';
import type { Data, Milestone, Program, WStep } from '../src/lib/model';
import { tasksOf } from '../src/lib/progress';
import type { Status } from '../src/lib/store';
import { lastText, waitFor, waitLine } from '../src/lib/waitlist';

// Small fake data: school a (two groups, one with its own row), school b (two batches), school c (none), school d (nothing).
const prog = (id: number, c: string, k: string, fr: string): Program => ({
  id, k, c, s: c.toUpperCase(), sf: c, p: `${k} 組`, pr: `${k} 組`, q: '5', we: '2027-02-01', wr: '', iv: '', fr, n: '',
  f: '心理學', city: '台北', rg: '北', ws: [],
} as Program);
const A1 = prog(0, 'a', 'a1', '2027-03-10'), A2 = prog(1, 'a', 'a2', '2027-03-10');
const B1 = prog(2, 'b', 'b1', '2027-03-02'), B2 = prog(3, 'b', 'b2', '2027-04-01');
const C1 = prog(4, 'c', 'c1', '2027-03-10'), D1 = prog(5, 'd', 'd1', '2027-03-10'), E1 = prog(6, 'e', 'e1', '2027-03-10');
const w = (o: Partial<WStep>): WStep => ({ c: 'a', k: '', batch: '', kind: 'register', step: '登錄就讀意願', st: '', en: '', how: '', n: '', ...o });
const W: WStep[] = [
  w({ st: '2027-03-12 12:00', en: '2027-03-24 17:00', how: '榜單查詢系統' }),
  w({ k: 'a2', step: '填寫備取意願書', en: '2027-03-26' }),
  w({ kind: 'last', step: '遞補作業截止', en: '2027-08-31' }),
  w({ c: 'b', batch: '第一梯次', step: '報到意願登記', st: '2027-03-03 09:00', en: '2027-03-09 23:59' }),
  w({ c: 'b', batch: '第二梯次', step: '報到意願登記', st: '2027-04-02 09:00', en: '2027-04-08 23:59' }),
  w({ c: 'b', kind: 'last', step: '遞補作業截止', n: '第1學期開學日' }),
  w({ c: 'c', kind: 'none', step: '備取免登記' }),
  w({ c: 'e', step: '網路報到意願登記', n: '依各學系規定期限' }),
];
const M: Milestone[] = [{ c: 'a', s: 'A', ev: 'enrollment', st: '2027-03-12 12:00', en: '2027-03-24 17:00', n: '線上報到' } as Milestone];
const data = { P: [A1, A2, B1, B2, C1, D1, E1], D: [], M, T: [], schools: [], verified: '2026-12-05', unpub: [], W } as unknown as Data;
const ids = (st?: Status, p = A1) => tasksOf(data, [p], {}, st ? { [p.k]: st } : {}).filter(t => t.id.includes('|wait')).map(t => t.id);

describe('waitlist registration on the checklist', () => {
  it('WAIT-01 a group marked 備取 gets its registration step with the cutoff', () => {
    const t = tasksOf(data, [A1], {}, { a1: 'wait' }).find(t => t.id === 'a1|wait')!;
    expect(t.title).toBe('登錄就讀意願');
    expect(t.kind).toBe('deadline');
    expect(t.at).toBe(+new Date(2027, 2, 24, 17, 0));
    expect(t.sub).toContain('截止 17:00');
    expect(t.hint).toBe('適用：備取生；榜單查詢系統');
  });
  it('WAIT-02 no registration step unless marked 備取', () => {
    for (const st of [undefined, 'pass1', 'out1', 'admit', 'out', 'enrolled', 'declined'] as const) expect(ids(st)).toEqual([]);
    expect(ids('wait')).toEqual(['a1|wait']);
  });
  it('WAIT-03 a school with batches gives each group the batch for its final results', () => {
    expect(waitFor(B1, W).reg.map(r => r.batch)).toEqual(['第一梯次']);
    expect(waitFor(B2, W).reg.map(r => r.batch)).toEqual(['第二梯次']);
  });
  it('WAIT-04 a row naming one group goes only to that group', () => {
    expect(waitFor(A1, W).reg.map(r => r.step)).toEqual(['登錄就讀意願']);
    expect(waitFor(A2, W).reg.map(r => r.step)).toEqual(['登錄就讀意願', '填寫備取意願書']);
    expect(ids('wait', A2)).toEqual(['a2|wait', 'a2|wait|1']);
  });
  it('WAIT-05 none says no registration; nothing at all says the brochure is silent', () => {
    expect(waitFor(C1, W)).toMatchObject({ reg: [], none: true });
    expect(waitLine(waitFor(C1, W))).toBe('若備取：免登記，等學校通知');
    expect(ids('wait', C1)).toEqual([]);
    expect(waitLine(waitFor(D1, W))).toBe('若備取：簡章未載備取登記步驟');
  });
  it('WAIT-12 a required registration without a date is shown, never a task or an event', () => {
    expect(waitLine(waitFor(E1, W))).toBe('若備取：網路報到意願登記，簡章未載日期，期限看學系公告');
    expect(ids('wait', E1)).toEqual([]);
    expect(buildIcs(data, ['e1'])).not.toContain('備取登記');
  });
  it('WAIT-06 the last day of filling places is text only, never a task or an event', () => {
    expect(lastText(waitFor(A1, W).last)).toBe('遞補作業至 8/31');
    expect(lastText(waitFor(B2, W).last)).toBe('');
    expect(lastText(waitFor(B2, W).last, true)).toBe('遞補作業：第1學期開學日');
    expect(tasksOf(data, [A1, B2], {}, { a1: 'wait', b2: 'wait' }).some(t => t.title === '遞補作業截止')).toBe(false);
    expect(buildIcs(data, ['a1', 'b2'])).not.toContain('遞補作業');
  });
  it('WAIT-07 the /plan line names the cutoff and step', () => {
    expect(waitLine(waitFor(A1, W))).toBe('若備取：3/24 17:00 前登錄就讀意願');
    expect(waitLine(waitFor(B2, W))).toBe('若備取：4/8 23:59 前報到意願登記');
  });
});

describe('waitlist registration in the calendar', () => {
  const unfold = (s: string) => s.replace(/\r\n /g, '');
  const events = (s: string) => unfold(s).split('BEGIN:VEVENT').slice(1);
  it('WAIT-08 one event per group with a register row, none for groups ruled out or admitted', () => {
    const cal = unfold(buildIcs(data, ['b1', 'b2']));
    expect(cal.match(/SUMMARY:【備取登記（若備取）】/g)).toHaveLength(2);
    for (const st of ['out1', 'out', 'declined', 'admit', 'enrolled'] as Status[]) expect(unfold(buildIcs(data, ['b2'], new Date(), { b2: st }))).not.toContain('備取登記');
    expect(unfold(buildIcs(data, ['b2'], new Date(), { b2: 'wait' }))).toContain('【備取登記（若備取）】');
  });
  it('WAIT-08 a 備取 cutoff at the same moment as the 正取 cutoff shares one event', () => {
    const ev = events(buildIcs(data, ['a1']));
    const both = ev.filter(e => e.includes('備取登記') || e.includes('報到'));
    expect(both).toHaveLength(1);
    expect(both[0]).toContain('【報到／備取登記（若錄取或備取）】');
    // 正取 admitted: plain enrolment event only.
    expect(unfold(buildIcs(data, ['a1'], new Date(), { a1: 'admit' }))).toContain('【報到（若錄取）】');
  });
  it('WAIT-08 a group marked 正取 keeps the plain enrolment event even when another group of the school is not marked', () => {
    const A3 = prog(7, 'a', 'a3', '2027-03-10');
    const d2 = { ...data, P: [...data.P, A3] } as Data;
    const cal = unfold(buildIcs(d2, ['a1', 'a3'], new Date(), { a1: 'admit' }));
    expect(cal).toContain('SUMMARY:【報到（若錄取）】');
    expect(cal).not.toContain('若錄取或備取');
    expect(cal.match(/SUMMARY:【備取登記（若備取）】/g)).toHaveLength(1); // a3 still gets its own 備取 event
  });
  it('WAIT-08 a group whose enrolment differs still gets its own 備取 event', () => {
    // a2: its step 填寫備取意願書 3/26 matches no enrolment cutoff, so it stays a separate event next to the merged one.
    const cal = unfold(buildIcs(data, ['a1', 'a2']));
    expect(cal).toContain('若錄取或備取');
    expect(cal).toContain('SUMMARY:【備取登記（若備取）】A 填寫備取意願書');
  });
  it('WAIT-05 a school with dated rows that match no results date says so instead of 簡章未載', () => {
    const late = { ...A1, fr: '2027-05-01' } as Program;
    expect(waitLine(waitFor(late, W))).toBe('若備取：依放榜梯次辦理登記，期限見簡章');
  });
  it('WAIT-08 UIDs stay when dates change or the list is reordered', () => {
    const uids = (d: Data, keys: string[]) => events(buildIcs(d, keys)).filter(e => e.includes('備取登記')).map(e => /UID:(\S+)/.exec(e)![1]).sort();
    const moved = { ...data, W: W.map(x => x.c === 'b' && x.kind === 'register' ? { ...x, en: x.en.replace(/-0(\d) 23:59$/, (_m, d) => `-1${d} 17:00`) } : x) } as Data;
    expect(moved.W!.find(x => x.batch === '第二梯次')!.en).toBe('2027-04-18 17:00');
    const a = uids(data, ['b1', 'b2']);
    expect(a).toHaveLength(2);
    expect(uids(moved, ['b2', 'b1'])).toEqual(a);
    expect(a.join()).not.toMatch(/2027/);
  });
});

describe('waitlist steps from the brochures (data/waitlist_steps.csv)', () => {
  const real = loadData();
  const find = (c: string, k = '') => real.P.find(p => p.c === c && p.p.includes(k))!;
  const tasks = (p: Program, st?: Status) => tasksOf(real, [p], {}, st ? { [p.k]: st } : {}).filter(t => t.id.includes('|wait'));
  it('WAIT-01 中原 備取 gets 登錄就讀意願 by 3/24 17:00', () => {
    for (const p of real.P.filter(p => p.c === 'cycu')) {
      const [t] = tasks(p, 'wait');
      expect(t.at).toBe(+new Date(2027, 2, 24, 17, 0));
      expect(t.d[0]).toEqual(new Date(2027, 2, 12));
    }
  });
  it('WAIT-02 nothing on the checklist without the 備取 mark', () => {
    const p = find('cycu');
    for (const st of [undefined, 'pass1', 'out1', 'admit', 'out', 'enrolled', 'declined'] as const) expect(tasks(p, st)).toEqual([]);
  });
  it('WAIT-03 成大 groups get the batch of their final results', () => {
    expect(waitFor(find('ncku', '心理學系碩士班甲組'), real.W).reg.map(r => r.en)).toEqual(['2027-03-09 23:59']);
    expect(waitFor(find('ncku', '行為醫學'), real.W).reg.map(r => r.en)).toEqual(['2027-04-08 23:59']);
  });
  it('WAIT-04 陽明交大 神經所乙組 has its own registration, other groups do not', () => {
    expect(waitFor(find('nycu', '神經科學'), real.W).reg.map(r => r.en)).toEqual(['2027-03-11 17:00']);
    expect(waitFor(find('nycu', '教育研究所'), real.W).reg).toEqual([]);
  });
  it('WAIT-05 清大 needs no registration', () => {
    const p = find('nthu');
    expect(waitLine(waitFor(p, real.W))).toBe('若備取：免登記，等學校通知');
    expect(tasks(p, 'wait')).toEqual([]);
  });
  it('WAIT-06 政大 fills places until 8/31, shown as text only', () => {
    const p = find('nccu');
    expect(lastText(waitFor(p, real.W).last)).toBe('遞補作業至 8/31');
    expect(buildIcs(real, [p.k])).not.toContain('遞補作業');
  });
  it('WAIT-12 南大 requires registration without a date: shown, not a task', () => {
    const p = find('nutn');
    expect(waitLine(waitFor(p, real.W))).toBe('若備取：網路報到意願登記，簡章未載日期，期限看學系公告');
    expect(tasks(p, 'wait')).toEqual([]);
  });
  it('WAIT-08 中原 正取 and 備取 cutoffs share one calendar event', () => {
    const cal = buildIcs(real, [find('cycu', '臨床').k]).replace(/\r\n /g, '');
    expect(cal).toContain('SUMMARY:【報到／備取登記（若錄取或備取）】中原 17:00');
    expect(cal).not.toContain('SUMMARY:【備取登記（若備取）】中原');
  });
  it('WAIT-10 every row has evidence and an audit log exists', () => {
    expect(existsSync(DATA_DIR + 'waitlist_steps.csv')).toBe(true);
    const rows = parseCsv(readFileSync(DATA_DIR + 'waitlist_steps.csv', 'utf8'));
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.evidence).toMatch(/^text\/[a-z]+\.txt:\d/);
    expect(real.W!.length).toBe(rows.length);
    expect(readdirSync(DATA_DIR).some(f => /^waitlist_steps_audit_\d{4}-\d\d-\d\d\.md$/.test(f))).toBe(true);
  });
});
