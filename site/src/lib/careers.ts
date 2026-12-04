// Build-time loader for data/careers/*.csv (official statistics only). Every file is optional.
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { DATA_DIR, read } from './load';

const GOV = /^https:\/\/[^/]+\.gov\.tw(\/|$)/;
const EDU = /^https:\/\/[^/]+\.edu\.tw(\/|$)/;
const num = z.string().regex(/^\d+(\.\d+)?$/);
const has = (f: string) => existsSync(DATA_DIR + 'careers/' + f);
function rows<T extends z.ZodType>(f: string, schema: T, keep: (r: Record<string, string>) => boolean = () => true): z.infer<T>[] {
  if (!has(f)) return [];
  return read('careers/' + f).map((r, i) => [r, i] as const).filter(([r]) => keep(r)).map(([r, i]) => {
    const v = schema.safeParse(r);
    if (!v.success) throw new Error(`careers/${f} row ${i + 2}: ${v.error.issues.map(x => `${x.path.join('.')} ${x.message}`).join(', ')}`);
    return v.data;
  });
}

export const Practitioner = z.object({ year: z.string().regex(/^\d{4}$/), kind: z.enum(['臨床心理師', '諮商心理師']), region: z.string().min(1), count: num, source_url: z.string().regex(GOV), table: z.string(), note: z.string() });
export const Exam = z.object({ year: z.string().regex(/^\d{4}$/), sitting: z.string(), kind: z.enum(['臨床心理師', '諮商心理師']), applicants: num, attendees: num, passed: num, pass_rate: num, source_url: z.string().regex(GOV), table: z.string(), note: z.string() });
export const Salary = z.object({ year: z.string(), occupation: z.string(), measure: z.string(), value: num, unit: z.string(), source_url: z.string().regex(GOV), table: z.string(), note: z.string() });
export const Opening = z.object({ date: z.string(), keyword: z.string(), region: z.string(), count: num, source_url: z.string().regex(GOV), dataset: z.string(), note: z.string() });
export const Outcome = z.object({ code: z.string(), department: z.string(), url: z.string(), level: z.enum(['department', 'university', 'career_center']), status: z.string(), latest: z.string(), checked: z.string(), evidence: z.string() });

// Outcome rows that were not found or not verified carry no usable link; skip them before validation.
const ok = (r: Record<string, string>) => r.status === 'ok';

export function careers() {
  const outcomes = [...rows('outcome_links_A.csv', Outcome, ok), ...rows('outcome_links_B.csv', Outcome, ok)]
    .filter(o => o.status === 'ok' && EDU.test(o.url));
  return {
    practitioners: rows('practitioners.csv', Practitioner),
    exam: rows('licensing_exam.csv', Exam),
    salary: rows('salary.csv', Salary),
    openings: rows('openings.csv', Opening),
    outcomes,
  };
}
