// Shared visual building blocks, rendered statically by Astro and inside Preact islands.
import type { Component, Data, Field, Program } from '../lib/model';
import { daysBetween, md, registrationOf, span } from '../lib/model';

/** Field identity: colour lives in CSS ([data-f]), the glyph lives here. `color` is for images (OG). */
export const FIELD_STYLE: Record<Field, { color: string; icon: string }> = {
  諮商: { color: '#0f8f86', icon: 'M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM19 9h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1v3l-4-3h-3' },
  臨床: { color: '#d4475e', icon: 'M2 12h4l2-5 4 10 2-5h8' },
  心理學: { color: '#3d6fd6', icon: 'M12 3a7 7 0 0 0-7 7c0 2.3 1 3.7 2 4.8V19a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-1h1.5a1.5 1.5 0 0 0 1.5-1.5V14l1.6-.8-1.6-3.2A7 7 0 0 0 12 3zM10 9.5h4M12 7.5v4' },
  認知神經: { color: '#7c4ddb', icon: 'M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M12 9.5V4M14.2 13.3l4.3 2.7M9.8 13.3l-4.3 2.7M12 4l-2-1.5M12 4l2-1.5M18.5 16l2.3-.3M18.5 16l.8 2.2M5.5 16l-2.3-.3M5.5 16l-.8 2.2' },
};

export function FieldIcon({ f, size = 18 }: { f: Field; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={FIELD_STYLE[f].icon} /></svg>;
}

export function FieldTag({ f }: { f: Field }) {
  return <span class="tag ftag" data-f={f}><FieldIcon f={f} size={14} />{f}</span>;
}

export interface Station { key: string; label: string; date: string; d: Date }

/** The program's journey: registration close → written exam → first results → interview → final results. */
export function stationsOf(p: Program, data: Pick<Data, 'D'>): Station[] {
  const reg = registrationOf(data as Data)[p.c];
  const out: Station[] = [];
  const add = (key: string, label: string, v?: string) => { const s = span(v); if (s) out.push({ key, label, date: v!.match(/\d{4}-\d\d-\d\d/)![0], d: s[0] }); };
  add('rg', '報名截止', reg?.en);
  add('we', '筆試', p.we);
  add('wr', '初試放榜', p.wr);
  add('iv', '口試', p.iv);
  add('fr', '放榜', p.fr);
  return out.sort((a, b) => +a.d - +b.d);
}

/**
 * Metro-map style route. With `today`, states are computed here; without it (static pages),
 * the page script reads data-date and marks stations as past / next.
 */
export function Route({ stations, today, tone = 'light', compact = false }: { stations: Station[]; today?: Date; tone?: 'light' | 'dark'; compact?: boolean }) {
  const nextIdx = today ? stations.findIndex(s => daysBetween(today, s.d) >= 0) : -1;
  return <ol class={`route ${tone}${compact ? ' compact' : ''}`} style={{ '--n': stations.length }} data-route>
    {stations.map((s, i) => {
      const state = !today ? '' : i < (nextIdx < 0 ? stations.length : nextIdx) ? ' is-past' : i === nextIdx ? ' is-next' : '';
      return <li class={`st${state}`} data-date={s.date}>
        <span class="lab">{s.label}</span><span class="dot" /><span class="dt n">{md(s.d)}</span>
      </li>;
    })}
  </ol>;
}

/** The next upcoming station, for a countdown. */
export const nextStation = (stations: Station[], today: Date) => stations.find(s => daysBetween(today, s.d) >= 0);

// Same hues as the list timeline: written exam dark teal, interview light teal, review amber.
const CP_COLOR: Record<string, string> = { 筆試: 'var(--brand2)', 口試: 'var(--tl2)', 面試: 'var(--tl2)', 書面審查: 'var(--amb)', 審查: 'var(--amb)' };
const cpColor = (cp: string) => CP_COLOR[cp] || Object.entries(CP_COLOR).find(([k]) => cp.includes(k))?.[1] || 'var(--gry)';
const pct = (w: string) => `${+(+w).toFixed(1)}%`;

/** How the final score is made: a strictly proportional bar, a legend, then each component's subjects. */
export function Weights({ comps }: { comps: Component[] }) {
  const scored = comps.filter(c => c.role === '計分' && +c.w > 0);
  const other = comps.filter(c => !scored.includes(c));
  const total = scored.reduce((n, c) => n + +c.w, 0);
  return <div class="weights">
    {scored.length > 0 && <>
      <div class="wbar" role="img" aria-label={`總成績組成：${scored.map(c => `${c.cp} ${pct(c.w)}`).join('、')}`}>
        {scored.map(c => <i style={{ flexBasis: `${+c.w}%`, background: cpColor(c.cp) }} />)}
      </div>
      <div class="wkey" aria-hidden="true">{scored.map(c => <span><i style={{ background: cpColor(c.cp) }} />{c.cp}<b class="n">{pct(c.w)}</b></span>)}</div>
    </>}
    {total > 0 && Math.abs(total - 100) > 0.5 && <p class="meta">各項權重合計 {total}%，詳見說明。</p>}
    <ul class="wlist">{[...scored, ...other].map(c => <li>
      <span class="wdot" style={{ background: scored.includes(c) ? cpColor(c.cp) : 'transparent', borderColor: cpColor(c.cp) }} />
      <div><b>{c.cp}</b>{c.role !== '計分' ? <span class="badge b-mut wrole">{c.role}，不計分</span> : <span class="n wpct">{pct(c.w)}</span>}
        {c.sj.length > 0 && <div class="wsj">{c.sj.map(x => <span>{x.t}{x.w && <b class="n">{x.w}</b>}</span>)}</div>}
        {c.n && <div class="meta">{c.n}</div>}</div>
    </li>)}</ul>
  </div>;
}

/** Program name split after 碩士班 / 學位學程 so it wraps at a meaningful point. */
export function ProgramName({ name }: { name: string }) {
  const m = /^(.*?(?:碩士班|碩士學位學程|學位學程))(.+)$/.exec(name);
  if (!m) return <>{name}</>;
  return <><span class="nb">{m[1]}</span><span class="nb">{m[2]}</span></>;
}
