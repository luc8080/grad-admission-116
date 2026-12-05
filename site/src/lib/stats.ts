// Official historical admission statistics (data/admission_stats.csv), build-time only.
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { DATA_DIR, loadData, read } from './load';

const int = z.string().regex(/^(\d+)?$/);
const Row = z.object({
  code: z.string(), program: z.string(), year: z.string().regex(/^1\d\d$/),
  quota: int, applicants: int, admitted: int,
  admit_rate: z.string().regex(/^(\d+(\.\d+)?)?$/), min_score: z.string().regex(/^(\d+(\.\d+)?)?$/),
  source_url: z.string().regex(/^https:\/\/[^/]+\.edu\.tw\//), table: z.string(), note: z.string(),
});
export type StatRow = z.infer<typeof Row> & {
  /** The count is applicants who passed the eligibility review, not everyone who applied. */
  passed: boolean;
  /** The count covers the whole institute, not just this group. */
  whole: boolean;
};

let cache: Record<string, StatRow[]> | null = null;
/** Rows by program key, newest year first. */
export function statsOf(): Record<string, StatRow[]> {
  if (cache) return cache;
  cache = {};
  if (!existsSync(DATA_DIR + 'admission_stats.csv')) return cache;
  const pid = new Map(loadData().P.map(p => [`${p.c}|${p.pr}`, p.k]));
  read('admission_stats.csv').forEach((r, i) => {
    const v = Row.safeParse(r);
    if (!v.success) throw new Error(`admission_stats.csv row ${i + 2}: ${v.error.issues.map(x => `${x.path.join('.')} ${x.message}`).join(', ')}`);
    const k = pid.get(`${r.code}|${r.program}`);
    if (!k) throw new Error(`admission_stats.csv row ${i + 2}: program not in psych_programs.csv`);
    (cache![k] ||= []).push({ ...v.data, passed: /資格審查|合格人數|資審合格/.test(v.data.note), whole: /整所/.test(v.data.note) });
  });
  for (const k in cache) cache[k].sort((a, b) => +b.year - +a.year);
  return cache;
}
