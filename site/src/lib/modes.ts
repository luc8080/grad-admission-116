// How a candidate does 成績複查 and 錄取報到 at each school (data/step_modes.csv, verified against each brochure), and the
// official system link a checklist step may carry (specs/step-links.md). A link is given only when the brochure says the
// step is done online AND the school's verified link for that step opens the system itself (kind system, not a portal
// or a status query): a wrong link misleads more than none.
import type { Program } from './model';

export type ModeStep = 'review' | 'enrol';
export interface StepMode { c: string; k: string; step: ModeStep; mode: 'online' | 'online+' | 'offline'; extra: string }
export interface StepLink { url: string; query?: boolean }

/** The row for this group: one naming it wins over the school's 全部 row (LINK-06). */
export const modeFor = (p: Pick<Program, 'c' | 'k'>, step: ModeStep, sm: StepMode[] = []) =>
  sm.find(m => m.k === p.k && m.step === step) ?? sm.find(m => m.c === p.c && !m.k && m.step === step);

/** LINK-01…05: the system link for this step, or undefined. `links` are the school's verified links by action. */
export function stepLink(p: Pick<Program, 'c' | 'k'>, step: ModeStep, sm: StepMode[] | undefined, links: Partial<Record<'score' | 'enrol', StepLink>> | undefined) {
  const m = modeFor(p, step, sm);
  if (!m || m.mode === 'offline') return undefined;
  const a = links?.[step === 'review' ? 'score' : 'enrol'];
  return a && !a.query ? a : undefined;
}

/** LINK-03: what is still owed after the online part, for the step's hint line. */
export const modeHint = (m?: StepMode) => (m?.mode === 'online+' && m.extra ? `線上完成後仍要：${m.extra}` : '');
