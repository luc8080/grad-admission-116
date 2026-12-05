import { describe, expect, it } from 'vitest';
import { hintsOf, loadData } from '../src/lib/load';
import { tasksOf } from '../src/lib/progress';

describe('progress tasks', () => {
  const data = loadData();
  const ntu = data.P.filter(p => p.c === 'ntu' && p.p.includes('臨床'));
  it('builds dated, ordered steps with school-level deadlines once', () => {
    const t = tasksOf(data, ntu, hintsOf());
    const ids = t.map(x => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter(i => i.endsWith('|registration'))).toHaveLength(ntu.length); // one per group
    expect(ids.some(i => i.endsWith('|we'))).toBe(true);
    for (let i = 1; i < t.length; i++) expect(+t[i].d[0]).toBeGreaterThanOrEqual(+t[i - 1].d[0]);
  });
  it('gives each group of one school its own registration step, never reusing the school-level tick', () => {
    const two = data.P.filter(p => p.c === 'ntu').slice(0, 2);
    const t = tasksOf(data, two);
    expect(t.filter(x => x.id === 'ntu|registration')).toHaveLength(0);
    expect(two.map(p => t.find(x => x.id === `${p.k}|registration`)!.sub)).toEqual(two.map(p => expect.stringContaining(p.p)));
  });
  it('keeps a group\'s tick when another group of the school is added', () => {
    const [a, b] = data.P.filter(p => p.c === 'ntu');
    const id = tasksOf(data, [a]).find(x => x.title === '完成網路報名')!.id;
    expect(tasksOf(data, [a, b]).some(x => x.id === id)).toBe(true);
    expect(tasksOf(data, [b]).some(x => x.id === id)).toBe(false);
  });
  it('calls 成大\'s letter cutoff the candidate\'s own step', () => {
    const t = tasksOf(data, [data.P.find(p => p.c === 'ncku' && p.p.includes('甲組'))!]);
    expect(t.find(x => x.id.endsWith('|rec'))!.title).toBe('登錄推薦人截止');
  });
  it('attaches recommendation-letter hints without inventing dates', () => {
    const t = tasksOf(data, ntu, hintsOf());
    // Letters with a cutoff are their own step; their hint says how many and how they are sent.
    expect(t.some(x => x.id.endsWith('|rec') && /封（必繳）/.test(x.hint || ''))).toBe(true);
    expect(t.every(x => x.d[0] instanceof Date)).toBe(true);
  });
});

describe('task order', () => {
  it('orders same-day deadlines by their cutoff time', async () => {
    const { tasksOf } = await import('../src/lib/progress');
    const { loadData } = await import('../src/lib/load');
    const data = loadData();
    const ts = tasksOf(data, data.P);
    for (let i = 1; i < ts.length; i++) expect(ts[i].at, `${ts[i - 1].who}${ts[i - 1].title} → ${ts[i].who}${ts[i].title}`).toBeGreaterThanOrEqual(ts[i - 1].at);
    const cycu = ts.filter(t => t.id.startsWith('cycu|') && t.kind === 'deadline' && t.d[1].getMonth() === 0 && t.d[1].getDate() === 14).map(t => t.title);
    if (cycu.length === 3) expect(cycu).toEqual(['完成網路報名', '繳交報名費', '上傳或寄送審查資料']);
  });
});

describe('next step', () => {
  it('skips a deadline once its stated time has passed, the same day', async () => {
    const { tasksOf, nextOf, endsAt, dueTime } = await import('../src/lib/progress');
    const { loadData } = await import('../src/lib/load');
    const data = loadData();
    const ts = tasksOf(data, data.P.filter(p => p.c === 'ncku').slice(0, 1));
    const reg = ts.find(t => t.id.endsWith('|registration'))!;
    const at = new Date(reg.at);
    expect(dueTime(reg)).toBe(`${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`);
    const before = new Date(reg.at - 60_000), after = new Date(reg.at + 60_000);
    expect(nextOf(ts, before, () => false)!.id).toBe(reg.id);
    expect(nextOf(ts, after, () => false)!.id).not.toBe(reg.id);
    // Exams stay current until the end of their last day.
    const ex = ts.find(t => t.kind === 'exam')!;
    expect(new Date(endsAt(ex)).getHours()).toBe(23);
  });
});

describe('school cutoffs of the same kind', () => {
  it('gives each of a school\'s two upload steps its own id', async () => {
    const { loadData } = await import('../src/lib/load');
    const { tasksOf } = await import('../src/lib/progress');
    const d = loadData();
    const ids = tasksOf(d, d.P.filter(p => p.c === 'nthu').slice(0, 1)).map(t => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter(i => /\|document_upload(\|1)?$/.test(i))).toHaveLength(2);
  });
});

describe('recommendation letters', () => {
  it('adds a letter step with its own cutoff for programs that ask for letters', async () => {
    const { loadData } = await import('../src/lib/load');
    const { tasksOf } = await import('../src/lib/progress');
    const d = loadData();
    const p = d.P.find(p => p.c === 'ncku' && p.p.includes('心理學系碩士班甲組'))!;
    const t = tasksOf(d, [p]).find(t => t.id === `${p.k}|rec`)!;
    expect(t.title).toBe('登錄推薦人截止');
    expect(new Date(t.at).getDate()).toBe(7); // the applicant enters the recommenders by 12/7 23:59
    expect(t.hint).toContain('2 封（必繳）');
  });
  it('adds nothing for programs without letters, and only 12 programs ask for them', async () => {
    const { loadData } = await import('../src/lib/load');
    const { tasksOf } = await import('../src/lib/progress');
    const d = loadData();
    expect(Object.values(d.L!).filter(l => l.req === '必繳')).toHaveLength(12);
    const p = d.P.find(p => p.c === 'fju' && p.p.includes('臨床'))!;
    expect(tasksOf(d, [p]).some(t => t.id.endsWith('|rec'))).toBe(false);
  });
});

describe('ticks saved under the old school-level id', () => {
  const data = loadData();
  const mem: Record<string, string> = {};
  const g = globalThis as any;
  g.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; } };
  g.window = { dispatchEvent: () => true };
  g.CustomEvent = class { constructor(public type: string) {} };
  it('move to the lone group of that school, and stay put when there are two', async () => {
    const { migrateDone, readDone } = await import('../src/lib/progress');
    const [a, b] = data.P.filter(p => p.c === 'ntu');
    mem['ga116.done'] = JSON.stringify(['ntu|registration']);
    migrateDone([a, b]);
    expect([...readDone()]).toEqual(['ntu|registration']);
    migrateDone([a]);
    expect([...readDone()]).toEqual([`${a.k}|registration`]);
  });
});

describe('candidate steps between the big dates', () => {
  const data = loadData();
  it('adds verified steps such as 市北 複試費 to the checklist, only for the groups they apply to', () => {
    const u = (w: string) => data.P.find(p => p.c === 'utaipei' && p.p.includes(w))!;
    expect(tasksOf(data, [u('諮商組')]).some(t => t.title === '繳交面（複）試費用')).toBe(true);
    expect(tasksOf(data, [u('教育心理組')]).some(t => t.title === '繳交面（複）試費用')).toBe(false);
  });
  it('keeps status-specific steps (低收入戶, 應考服務) out of the checklist', () => {
    const t = tasksOf(data, data.P);
    expect(t.some(x => /低收|應考服務/.test(x.title + (x.hint || '')))).toBe(false);
  });
  it('makes a repeated step one tick listing every date', () => {
    const p = data.P.find(p => p.c === 'nknu')!;
    const w = tasksOf(data, [p]).filter(t => t.title === '查詢備取遞補公告');
    expect(w).toHaveLength(1);
    expect(w[0].hint).toContain('共 6 次');
  });
  it('gives every candidate step evidence and a date', () => {
    expect((data.C || []).length).toBeGreaterThan(100);
    expect((data.C || []).every(c => c.st || c.en)).toBe(true);
  });
});
