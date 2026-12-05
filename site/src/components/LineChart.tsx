// Accessible multi-series line chart: one y-axis, crosshair + tooltip on hover/focus, end labels, legend, table view.
import { useEffect, useRef, useState } from 'preact/hooks';

export interface Point { x: number; y: number | null; note?: string }
export interface Series { name: string; cls: string; shape: 'circle' | 'square'; points: Point[] }

const M = { t: 16, r: 84, b: 28, l: 48 };

function niceMax(v: number) {
  const p = 10 ** Math.floor(Math.log10(v || 1)), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export default function LineChart({ title, series, unit = '', dp = 0, xLabel = (x: number) => String(x), yMax, mark: note }: {
  title: string; series: Series[]; unit?: string; /** max decimals shown */ dp?: number; xLabel?: (x: number) => string; yMax?: number;
  /** A vertical annotation, e.g. a series break. */
  mark?: { x: number; label: string };
}) {
  // Draw at the container's real width so text stays at its CSS size on phones.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(300, Math.round(el.clientWidth))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const H = W < 520 ? 220 : 260;
  const f = (v: number) => v.toLocaleString('zh-TW', { maximumFractionDigits: dp });
  const xs = [...new Set(series.flatMap(s => s.points.map(p => p.x)))].sort((a, b) => a - b);
  const vals = series.flatMap(s => s.points.map(p => p.y).filter((y): y is number => y != null));
  // Round tick steps (50, not 62.5): pick a nice step for about four intervals, then the top that covers the data.
  const step = yMax ? yMax / 4 : niceMax(Math.max(...vals) * 1.05 / 4);
  const top = yMax ?? step * Math.ceil(Math.max(...vals) * 1.05 / step);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => step * i);
  const X = (x: number) => M.l + (xs.length < 2 ? 0.5 : (x - xs[0]) / (xs[xs.length - 1] - xs[0])) * (W - M.l - M.r);
  const Y = (y: number) => H - M.b - y / top * (H - M.t - M.b);
  const [at, setAt] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const near = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect(), px = (clientX - r.left) / r.width * W;
    let best = 0; xs.forEach((x, i) => { if (Math.abs(X(x) - px) < Math.abs(X(xs[best]) - px)) best = i; });
    setAt(best);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setAt(i => Math.max(0, Math.min(xs.length - 1, (i ?? xs.length - 1) + (e.key === 'ArrowRight' ? 1 : -1)))); }
    if (e.key === 'Escape') setAt(null);
  };
  const path = (s: Series) => s.points.filter(p => p.y != null).map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y!).toFixed(1)}`).join('');
  const mark = (s: Series, x: number, y: number, r = 4.5) => s.shape === 'circle'
    ? <circle cx={x} cy={y} r={r} class={`mk ${s.cls}`} />
    : <rect x={x - r} y={y - r} width={r * 2} height={r * 2} rx={1.5} class={`mk ${s.cls}`} />;
  // End labels: nudge apart only by the minimum needed, with the value in the label.
  const ends = series.map(s => { const p = [...s.points].reverse().find(p => p.y != null)!; return { s, p, y: Y(p.y!) }; }).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
  const ax = at != null ? xs[at] : null;
  const tipLeft = ax != null ? X(ax) / W * 100 : 0;

  return <figure class="chart">
    <figcaption class="ch-title">{title}</figcaption>
    {series.length > 1 && <div class="ch-legend" aria-hidden="true">{series.map(s => <span><svg width="22" height="10"><line x1="1" y1="5" x2="21" y2="5" class={`ln ${s.cls}`} />{mark(s, 11, 5, 3.5)}</svg>{s.name}</span>)}</div>}
    <div class="ch-plot" ref={box}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0}
        aria-label={`${title}。${series.map(s => `${s.name}：${s.points.filter(p => p.y != null).map(p => `${xLabel(p.x)} ${f(p.y!)}${unit}`).join('、')}`).join('；')}`}
        onPointerMove={e => near(e.clientX)} onPointerDown={e => near(e.clientX)} onPointerLeave={() => setAt(null)} onKeyDown={onKey} onBlur={() => setAt(null)}>
        {ticks.map(t => <g><line x1={M.l} x2={W - M.r} y1={Y(t)} y2={Y(t)} class="grid" /><text x={M.l - 8} y={Y(t) + 4} class="tick" text-anchor="end">{f(t)}</text></g>)}
        {xs.map((x, i) => ((xs.length <= 12 && W >= 520) || (xs.length - 1 - i) % 2 === 0) && <text x={X(x)} y={H - 8} class="tick" text-anchor="middle">{xLabel(x)}</text>)}
        {note && <g class="annot"><line x1={X(note.x) - (X(xs[1] ?? xs[0]) - X(xs[0])) / 2} x2={X(note.x) - (X(xs[1] ?? xs[0]) - X(xs[0])) / 2} y1={M.t} y2={H - M.b} /><text x={X(note.x) - (X(xs[1] ?? xs[0]) - X(xs[0])) / 2 + 6} y={M.t + 10}>{note.label}</text></g>}
        {ax != null && <line x1={X(ax)} x2={X(ax)} y1={M.t} y2={H - M.b} class="xhair" />}
        {series.map(s => <path d={path(s)} class={`ln ${s.cls}`} />)}
        {series.map(s => s.points.filter(p => p.y != null).map(p => mark(s, X(p.x), Y(p.y!), p.x === ax ? 5.5 : 4)))}
        {ends.map(e => <text x={X(e.p.x) + 10} y={e.y + 4} class="endlab">{series.length > 1 ? `${e.s.name} ` : ''}{f(e.p.y!)}{unit}</text>)}
      </svg>
      {ax != null && <div class="ch-tip" style={{ left: `${tipLeft}%` }} role="status">
        <div class="tt-h">{xLabel(ax)}</div>
        {series.map(s => { const p = s.points.find(p => p.x === ax); return p && p.y != null && <div class="tt-r"><svg width="14" height="4"><line x1="0" y1="2" x2="14" y2="2" class={`ln ${s.cls}`} /></svg><b class="n">{f(p.y)}{unit}</b><span>{s.name}</span>{p.note && <small>{p.note}</small>}</div>; })}
      </div>}
    </div>
    <details class="ch-table"><summary>資料表</summary>
      <table><thead><tr><th>年</th>{series.map(s => <th>{s.name}{unit && `（${unit}）`}</th>)}</tr></thead>
        <tbody>{xs.map(x => <tr><td class="n">{xLabel(x)}</td>{series.map(s => { const p = s.points.find(p => p.x === x); return <td class="n">{p && p.y != null ? f(p.y) : '—'}{p?.note && <small> {p.note}</small>}</td>; })}</tr>)}</tbody></table>
    </details>
  </figure>;
}
