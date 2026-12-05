// Written-exam subjects grouped into a few topics, so applicants can see which programs one set of preparation covers.
// Build-time only. Schools name subjects freely; the grouping goes by the subject's wording (including what it says it covers).
import { extrasOf, loadData } from './load';

export const TOPICS = ['普通心理學', '研究法與統計', '諮商與輔導', '臨床與變態', '專門心理學', '教育心理學', '英文', '國文', '其他'] as const;
export type Topic = typeof TOPICS[number];

/** What each topic gathers, in words shown on the page. */
export const TOPIC_NOTE: Record<Topic, string> = {
  普通心理學: '普通心理學、基礎心理學、心理學',
  研究法與統計: '研究法、統計、心理測驗、實驗法',
  諮商與輔導: '諮商理論與實務、輔導與諮商、諮商心理學',
  臨床與變態: '臨床心理學、變態心理學、心理衡鑑',
  專門心理學: '發展、認知、社會、人格、知覺與生理、工商組織',
  教育心理學: '教育心理學',
  英文: '英文',
  國文: '國文',
  其他: '特殊教育概論、社會文化專題等',
};

const RULES: [Topic, RegExp][] = [
  ['英文', /英文/],
  ['國文', /國文/],
  ['研究法與統計', /研究法|研究方法|統計|測驗|實驗法|心理學方法/],
  ['臨床與變態', /臨床|變態|衡鑑/],
  ['諮商與輔導', /諮商|輔導|助人/],
  ['教育心理學', /教育心理/],
  ['專門心理學', /人格|社會心理|社會與性格|發展|認知|知覺|生理|工業|工商/],
  ['普通心理學', /普通心理|基礎心理|^心理學$|心理學與研究法|含心理學[、，）)]|心理學基礎/],
  ['其他', /特殊教育|社會文化/],
];

/** Topics a subject name covers; throws when no rule matches, so a new subject name is never silently dropped. */
export function topicsOf(subject: string): Topic[] {
  const t = RULES.filter(([, re]) => re.test(subject)).map(([k]) => k);
  if (!t.length) throw new Error(`subjects.ts: no topic for written-exam subject "${subject}"`);
  return t;
}

export interface ProgramTopics { k: string; c: string; s: string; p: string; f: string; topics: Topic[]; subjects: string[] }

/** Per program: its written-exam subjects and their topics (empty for programs without a written exam). */
export function programTopics(): ProgramTopics[] {
  const X = extrasOf() || {};
  return loadData().P.map(p => {
    const subjects = (X[p.k]?.c || []).filter(c => c.cp.includes('筆試')).flatMap(c => c.sj.map(s => s.t));
    const topics = TOPICS.filter(t => subjects.some(s => topicsOf(s).includes(t)));
    return { k: p.k, c: p.c, s: p.s, p: p.p, f: p.f, topics, subjects };
  });
}
