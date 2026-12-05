// Eligibility for applicants from other majors and working applicants (data/program_eligibility.csv), build-time only.
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { DATA_DIR, loadData, read } from './load';

export const BG = ['none', 'remedial_non_major', 'remedial_all', 'remedial_case', 'threshold'] as const;
export const EQUIV = ['moe_default', 'no_art7', 'art5_6_only', 'degree_only', 'extra_req'] as const;
export const INSERV = ['none', 'shared', 'separate', 'zero', 'welcome'] as const;

const Row = z.object({
  code: z.string(), program: z.string(),
  bg: z.enum(BG), threshold_note: z.string(), remedial_note: z.string(),
  remedial_credits_max: z.string().regex(/^(\d+)?$/),
  equiv: z.enum(EQUIV), equiv_note: z.string(),
  in_service: z.enum(INSERV), in_service_note: z.string(),
  source: z.string().regex(/^text\/[a-z]+\.txt:\d+(;\d+|;text\/[a-z]+\.txt:\d+)*$/),
});
export type Elig = z.infer<typeof Row>;

/** The three groups shown to visitors (list filter, guide page). */
export const GROUPS = ['不限科系', '入學後補修', '報考前有條件'] as const;
export type Group = typeof GROUPS[number];
export const groupOf = (bg: Elig['bg']): Group => bg === 'none' ? '不限科系' : bg === 'threshold' ? '報考前有條件' : '入學後補修';

export const BG_TEXT: Record<Elig['bg'], string> = {
  none: '簡章未設背景限制，也未要求補修',
  remedial_non_major: '不限科系；非本科系錄取者須補修',
  remedial_all: '錄取者一律須補修',
  remedial_case: '不限科系；是否補修依修課紀錄個別認定',
  threshold: '報考前須符合特定條件',
};
export const EQUIV_TEXT: Record<Elig['equiv'], string> = {
  moe_default: '依教育部同等學力認定標準',
  no_art7: '依教育部標準，但不受理第七條（專業領域卓越成就）',
  art5_6_only: '只受理第五、六條',
  degree_only: '簡章只寫學士學位，未列同等學力',
  extra_req: '同等學力者另有條件',
};
export const INSERV_TEXT: Record<Elig['in_service'], string> = {
  none: '簡章未區分在職生',
  shared: '一般生與在職生共用名額',
  separate: '另設在職生名額',
  zero: '只招一般生（在職生名額 0）',
  welcome: '歡迎在職者報考，未另設名額',
};

let cache: Record<string, Elig> | null = null;
/** Eligibility by program key. Throws if a row does not match a program, so data and site stay in step. */
export function eligibilityOf(): Record<string, Elig> {
  if (cache) return cache;
  cache = {};
  if (!existsSync(DATA_DIR + 'program_eligibility.csv')) return cache;
  const pid = new Map(loadData().P.map(p => [`${p.c}|${p.pr}`, p.k]));
  read('program_eligibility.csv').forEach((r, i) => {
    const v = Row.safeParse(r);
    if (!v.success) throw new Error(`program_eligibility.csv row ${i + 2}: ${v.error.issues.map(x => `${x.path.join('.')} ${x.message}`).join(', ')}`);
    const k = pid.get(`${r.code}|${r.program}`);
    if (!k) throw new Error(`program_eligibility.csv row ${i + 2}: program not in psych_programs.csv`);
    cache![k] = v.data;
  });
  return cache;
}
