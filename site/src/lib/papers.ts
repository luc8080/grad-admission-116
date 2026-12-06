// Official past-exam-paper pages by school (data/past_papers.csv), build-time only. The site links; it never copies papers.
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { DATA_DIR, read } from './load';

const Row = z.object({
  code: z.string(),
  url: z.string().regex(/^(https:\/\/[^/]+\.edu\.tw\/\S*)?$/, 'empty or https .edu.tw url'),
  host: z.enum(['library', 'admissions', 'department', '']),
  scope: z.enum(['department', 'school', 'none']),
  access: z.enum(['public', 'login', 'unclear', '']),
  years: z.string(), note: z.string(),
  status: z.enum(['ok', 'not_public', 'not_found', 'unverified']),
  checked: z.string(),
  // A second official page at the same school (e.g. another psychology department's papers), shown as its own link.
  url2: z.string().regex(/^(https:\/\/[^/]+\.edu\.tw\/\S*)?$/, 'empty or https .edu.tw url').default(''),
  label2: z.string().default(''),
  // Department of the main link, named when the school has a second link (otherwise the main link reads 本系).
  label: z.string().default(''),
}).refine(r => !r.url2 === !r.label2, 'url2 and label2 go together')
  .refine(r => !r.url2 || r.scope !== 'department' || !!r.label, 'label names the main department when url2 is set');
export type Paper = z.infer<typeof Row>;
export const HOST: Record<string, string> = { library: '圖書館', admissions: '招生單位', department: '系所', '': '' };

let cache: Record<string, Paper> | null = null;
export function papersOf(): Record<string, Paper> {
  if (cache) return cache;
  cache = {};
  if (!existsSync(DATA_DIR + 'past_papers.csv')) return cache;
  read('past_papers.csv').forEach((r, i) => {
    const v = Row.safeParse(r);
    if (!v.success) throw new Error(`past_papers.csv row ${i + 2}: ${v.error.issues.map(x => `${x.path.join('.')} ${x.message}`).join(', ')}`);
    // Only verified pages are linked; a page that says papers are not public is linked so people can see that for themselves.
    cache![v.data.code] = { ...v.data, url: ['ok', 'not_public'].includes(v.data.status) ? v.data.url : '' };
  });
  return cache;
}
