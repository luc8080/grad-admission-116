import { describe, expect, it } from 'vitest';
import { loadData } from '../src/lib/load';
import { span } from '../src/lib/model';
import { programTopics, topicsOf } from '../src/lib/subjects';

describe('subject topics', () => {
  const pt = programTopics();
  const P = Object.fromEntries(loadData().P.map(p => [p.k, p]));
  it('covers every program, and only programs with a written exam have topics', () => {
    expect(pt).toHaveLength(62);
    for (const x of pt) expect(x.topics.length > 0, `${x.s} ${x.p}`).toBe(!!span(P[x.k].we));
  });
  it('groups subject names by what they say they cover', () => {
    expect(topicsOf('普通心理學')).toEqual(['普通心理學']);
    expect(topicsOf('心理與教育統計學')).toEqual(['研究法與統計']);
    expect(topicsOf('輔導與諮商（含英文）')).toEqual(['英文', '諮商與輔導']);
    expect(topicsOf('諮商心理學（含心理學、諮商理論與技術）')).toEqual(['諮商與輔導', '普通心理學']);
    expect(topicsOf('變態心理學與臨床心理學')).toEqual(['臨床與變態']);
    expect(() => topicsOf('天文學')).toThrow();
  });
});
