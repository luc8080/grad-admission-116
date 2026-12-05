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
    expect(ids).toContain('ntu|registration');
    expect(ids.some(i => i.endsWith('|we'))).toBe(true);
    for (let i = 1; i < t.length; i++) expect(+t[i].d[0]).toBeGreaterThanOrEqual(+t[i - 1].d[0]);
  });
  it('shares school deadlines between programs of one school', () => {
    const two = data.P.filter(p => p.c === 'ntu').slice(0, 2);
    const t = tasksOf(data, two);
    expect(t.filter(x => x.id === 'ntu|registration')).toHaveLength(1);
    expect(t.find(x => x.id === 'ntu|registration')!.sub).toContain('2 組共用');
  });
  it('attaches recommendation-letter hints without inventing dates', () => {
    const t = tasksOf(data, ntu, hintsOf());
    expect(t.some(x => x.hint?.includes('推薦信'))).toBe(true);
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
    const ts = tasksOf(data, data.P.filter(p => p.c === 'ncku'));
    const reg = ts.find(t => t.id === 'ncku|registration')!;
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
    const ids = tasksOf(d, d.P.filter(p => p.c === 'nthu')).map(t => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('nthu|document_upload');
    expect(ids).toContain('nthu|document_upload|1');
  });
});
