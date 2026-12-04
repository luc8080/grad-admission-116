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
