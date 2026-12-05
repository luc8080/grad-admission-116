// 整季總覽: every group in the visitor's list on one Nov–Apr axis, with the same marks as /list, plus what only a list
// can show: the days whose written exams clash, each school's enrolment cutoff, and where that cutoff comes before
// another school's results. Every mark carries its own label; the checklist and the offers table hold the same data as text.
import type { Clash, Data, Program } from '../lib/model';
import { SEASON_END, SEASON_START, fspan, md, registrationOf, seasonPos, span } from '../lib/model';
import type { OfferRow, Squeeze } from '../lib/offers';

const pct = (d: Date) => `${seasonPos(d)}%`;
const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export default function SeasonChart({ data, ps, clashes, rows, squeezes, today }: {
  data: Data; ps: Program[]; clashes: Clash[]; rows: OfferRow[]; squeezes: Squeeze[]; today: Date;
}) {
  const reg = registrationOf(data);
  const months = Array.from({ length: 6 }, (_, m) => new Date(2026, 10 + m, 1));
  const width = 100 / (Math.round((+SEASON_END - +SEASON_START) / 864e5) + 1);
  // Clash days: firm wins over maybe when both fall on one day.
  const cday: Record<string, 'x' | 'm'> = {};
  for (const c of clashes) cday[c.d] = cday[c.d] === 'x' || !c.unknown ? 'x' : 'm';
  // Axis labels for clash days; days less than a week apart share one label so they do not overprint.
  const cgroups: Date[][] = [];
  for (const d of Object.keys(cday).sort().map(d => new Date(d + 'T00:00:00'))) {
    const g = cgroups[cgroups.length - 1];
    if (g && (+d - +g[g.length - 1]) / 864e5 < 7) g.push(d); else cgroups.push([d]);
  }
  const inClash = new Set(clashes.flatMap(c => c.ids));
  const byK = Object.fromEntries(rows.map(r => [r.p.k, r]));
  const squeezeOf = (p: Program) => squeezes.find(q => q.mine.some(m => m.k === p.k));
  const order = [...ps].sort((a, b) => (span(a.we)?.[0]?.getTime() ?? span(a.iv)?.[0]?.getTime() ?? 9e15) - (span(b.we)?.[0]?.getTime() ?? span(b.iv)?.[0]?.getTime() ?? 9e15));
  const mk = (v: string, cls: string, what: string, p: Program) => {
    const s = span(v); if (!s) return null;
    const style: Record<string, string> = { left: pct(s[0]) };
    if (cls === 'we') style.width = `${Math.max(0.8, seasonPos(s[1]) - seasonPos(s[0]) + width)}%`;
    const t = `${p.s} ${what} ${fspan(v)}`;
    return <i class={cls} style={style} title={t} role="img" aria-label={t} />;
  };
  return <div class="sc">
    <div class="key sc-key" aria-hidden="true">
      <span><i class="k-rg" />報名期</span><span><i class="k-we" />筆試</span><span><i class="k-wr" />初試放榜</span><span><i class="k-iv" />口試</span>
      <span><i class="k-fr" />放榜</span><span><i class="k-en" />報到截止（若錄取）</span><span><i class="k-cx" />筆試撞期</span><span><i class="k-td" />今天</span>
    </div>
    <div class="sc-scroll"><div class="sc-plot">
      <div class="sc-axis" aria-hidden="true">{months.map(m => <span style={{ left: pct(m) }}>{m.getMonth() + 1} 月</span>)}
        {cgroups.map(g => <span class="cx" style={{ left: pct(g[0]) }}>{g.map(d => md(d)).join('・')}</span>)}</div>
      <div class="sc-body">
        {Object.entries(cday).map(([d, k]) => <i class={`sc-band ${k}`} style={{ left: pct(new Date(d + 'T00:00:00')), width: `max(${width}%, 4px)` }} title={`${md(new Date(d + 'T00:00:00'))} ${k === 'x' ? '筆試撞期' : '可能撞期'}`} />)}
        {months.slice(1).map(m => <i class="sc-ml" style={{ left: pct(m) }} />)}
        <i class="tdy" style={{ left: pct(today) }} />
        {order.map(p => {
          const r = reg[p.c], rs = r && span(`${r.st} ${r.en}`);
          const o = byK[p.k], q = squeezeOf(p);
          const last = q && q.waiting.reduce((a, w) => (w.fr > a ? w.fr : a), q.waiting[0].fr);
          const later = o?.later.map(m => span(m.en || m.st)?.[1]).filter((d): d is Date => !!d) || [];
          const beyond = later.find(d => day(d) > SEASON_END);
          return <div class="sc-row">
            <div class="sc-name"><b>{p.s}</b> {p.p}{inClash.has(p.id) && <span class="sc-flag">撞期</span>}</div>
            <div class="gt sc-lane">
              {rs && <i class="rg" style={{ left: pct(rs[0]), width: `${Math.max(0.8, seasonPos(rs[1]) - seasonPos(rs[0]))}%` }} title={`${p.s} 報名 ${fspan(`${r.st} ${r.en}`)}`} role="img" aria-label={`${p.s} 報名 ${fspan(`${r.st} ${r.en}`)}`} />}
              {q && last && <i class="sc-wait" style={{ left: pct(q.byEnd), width: `${seasonPos(last) - seasonPos(q.byEnd)}%` }} title={`${md(q.byEnd)} 要先決定是否報到，${[...new Set(q.waiting.map(w => w.p.s))].join('、')}還沒放榜`} />}
              {mk(p.we, 'we', '筆試', p)}{mk(p.wr, 'wr', '初試放榜', p)}{mk(p.iv, 'iv', '口試', p)}{mk(p.fr, 'fr', '放榜', p)}
              {o?.byEnd && <i class="en" style={{ left: pct(o.byEnd) }} title={`${p.s} 報到截止 ${md(o.byEnd)}（若錄取）`} role="img" aria-label={`${p.s} 報到截止 ${md(o.byEnd)}（若錄取）`} />}
              {beyond && <span class="sc-more" title={`之後還要報到：${md(beyond)}`}>→ {md(beyond)}</span>}
            </div>
          </div>;
        })}
      </div>
    </div></div>
    {squeezes.length > 0 && <p class="meta sc-note"><i class="k-wait" aria-hidden="true" />虛線：報到截止時，還有學校沒放榜。詳見下方「放榜與報到」。</p>}
  </div>;
}
