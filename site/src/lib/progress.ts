// Preparation progress: dated steps derived from the data, ticked off by the visitor (stored only in this browser).
import { useEffect, useState } from 'preact/hooks';
import { type Data, type Program, span, tm } from './model';

/** Per program, whether the brochure asks for documents / recommendation letters (from program_requirements.csv). */
export type ReqHints = Record<string, { docs?: boolean; rec?: string }>;

export interface Task {
  id: string;          // stable: school-level `${code}|${event}`, program-level `${key}|${step}`
  d: [Date, Date];
  title: string;       // what to do
  who: string;         // school short name
  sub: string;         // program name(s) or detail
  hint?: string;       // extra reminder, e.g. 需推薦信 2 封
  kind: 'deadline' | 'exam' | 'result';
}

const STEP: Record<string, { title: string; kind: Task['kind'] }> = {
  registration: { title: '完成網路報名', kind: 'deadline' },
  payment: { title: '繳交報名費', kind: 'deadline' },
  document_upload: { title: '上傳或寄送審查資料', kind: 'deadline' },
  we: { title: '筆試', kind: 'exam' },
  wr: { title: '查看初試放榜／口試名單', kind: 'result' },
  iv: { title: '口試', kind: 'exam' },
  fr: { title: '查看放榜結果', kind: 'result' },
};

export function tasksOf(data: Data, ps: Program[], hints: ReqHints = {}): Task[] {
  const out: Task[] = [];
  const push = (id: string, v: string, step: string, who: string, sub: string, hint?: string) => {
    const s = span(v); if (s) out.push({ id, d: s, title: STEP[step].title, who, sub, hint, kind: STEP[step].kind });
  };
  for (const c of [...new Set(ps.map(p => p.c))]) {
    const mine = ps.filter(p => p.c === c);
    const names = mine.length > 1 ? `${mine.length} 組共用` : mine[0].p;
    const recs = mine.map(p => hints[p.k]?.rec).filter(Boolean);
    const docs = mine.some(p => hints[p.k]?.docs);
    for (const d of data.D.filter(d => d.c === c)) {
      const time = tm(d.en) ? `截止 ${tm(d.en)}` : '';
      const extra = d.ev === 'document_upload' || (d.ev === 'registration' && !data.D.some(x => x.c === c && x.ev === 'document_upload'))
        ? [docs && '依簡章準備應繳資料', recs.length && `推薦信：${[...new Set(recs)].join('／')}`].filter(Boolean).join('；') : '';
      push(`${c}|${d.ev}`, d.en, d.ev, d.s, [time, names].filter(Boolean).join('・'), extra || undefined);
    }
  }
  for (const p of ps) for (const step of ['we', 'wr', 'iv', 'fr'] as const) push(`${p.k}|${step}`, p[step], step, p.s, p.p);
  return out.sort((a, b) => +a.d[0] - +b.d[0] || a.id.localeCompare(b.id));
}

const KEY = 'ga116.done';
const EVT = 'ga116:done';
export function readDone(): Set<string> {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return new Set(Array.isArray(v) ? v.filter(x => typeof x === 'string') : []); } catch { return new Set(); }
}
export function toggleDone(id: string) {
  const s = readDone();
  s.has(id) ? s.delete(id) : s.add(id);
  try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent(EVT));
}
export function useDone() {
  const [done, setDone] = useState<Set<string>>(new Set());
  useEffect(() => {
    const r = () => setDone(readDone());
    r(); window.addEventListener(EVT, r); window.addEventListener('storage', r);
    return () => { window.removeEventListener(EVT, r); window.removeEventListener('storage', r); };
  }, []);
  return done;
}
