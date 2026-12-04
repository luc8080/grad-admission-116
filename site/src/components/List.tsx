import { useEffect, useState } from 'preact/hooks';
import { useSelection, useToday } from '../lib/hooks';
import { toggleKey } from '../lib/store';
import { FieldTag } from './Visual';
import { type Data, type Program, FIELDS, REGIONS, daysBetween, fspan, md, pd, registrationOf, seasonDays, seasonPos, span, tm } from '../lib/model';

type Sort = 'we' | 'fr' | 'q' | 's';
interface Filters { q: string; f: string; rg: string; w: string; sort: Sort }
const ALL = '全部';

function readFilters(): Filters {
  const u = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
  const pick = (k: string, ok: string[]) => (ok.includes(u.get(k) || '') ? u.get(k)! : ALL);
  return { q: u.get('q') || '', f: pick('f', FIELDS), rg: pick('rg', REGIONS), w: pick('w', ['有筆試', '免筆試']), sort: (['we', 'fr', 'q', 's'].includes(u.get('sort') || '') ? u.get('sort') : 'we') as Sort };
}
function writeFilters(F: Filters) {
  const u = new URLSearchParams();
  if (F.q) u.set('q', F.q);
  if (F.f !== ALL) u.set('f', F.f);
  if (F.rg !== ALL) u.set('rg', F.rg);
  if (F.w !== ALL) u.set('w', F.w);
  if (F.sort !== 'we') u.set('sort', F.sort);
  history.replaceState(null, '', u.toString() ? `?${u}` : location.pathname);
}
function useWide() {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = matchMedia('(min-width: 901px)');
    const h = () => setWide(mq.matches);
    h(); mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  return wide;
}

export default function List({ data, buildDate, sampleKeys }: { data: Data; buildDate: string; sampleKeys: string[] }) {
  const today = useToday(buildDate);
  const sel = useSelection(sampleKeys);
  const wide = useWide();
  const [F, setF] = useState<Filters>({ q: '', f: ALL, rg: ALL, w: ALL, sort: 'we' });
  const [open, setOpen] = useState(false);
  useEffect(() => { setF(readFilters()); }, []);
  const set = (patch: Partial<Filters>) => { const n = { ...F, ...patch }; setF(n); writeFilters(n); };
  const reg = registrationOf(data);
  const q = F.q.trim();
  const ps = data.P.filter(p => (F.f === ALL || p.f === F.f) && (F.rg === ALL || p.rg === F.rg) && (F.w === ALL || (F.w === '有筆試') === !!span(p.we)) && (!q || (p.s + p.sf + p.p + p.city).includes(q)));
  const far = new Date(2099, 0);
  const sk: Record<Sort, (p: Program) => Date | number | string> = { we: p => span(p.we)?.[0] || far, fr: p => span(p.fr)?.[0] || far, q: p => -(parseInt(p.q.replace(/\D/g, '')) || 0), s: p => p.c };
  ps.sort((x, y) => { const a = sk[F.sort](x), b = sk[F.sort](y); return a < b ? -1 : a > b ? 1 : 0; });

  const seg = (name: string, key: 'f' | 'rg' | 'w', opts: string[]) => (
    <div class="seg" role="group" aria-label={name}>{[ALL, ...opts].map(o =>
      <button class="chip" aria-pressed={F[key] === o} onClick={() => set({ [key]: o } as Partial<Filters>)}>{o === ALL ? ALL + name : o}</button>)}</div>);
  const N = seasonDays();
  const mw = `${100 / N * 30.4}%`;
  const at = (v: string, cls: string, t: string) => {
    const s = span(v); if (!s) return null;
    const style: Record<string, string> = { left: `${seasonPos(s[0])}%` };
    if (cls === 'we') style.width = `${Math.max(0.8, seasonPos(s[1]) - seasonPos(s[0]) + 100 / N)}%`;
    return <i class={cls} style={style} title={`${t} ${fspan(v)}`} />;
  };
  const short = (l: string, v: string) => span(v) ? <span>{l} <b class="n">{fspan(v)}</b></span> : null;
  const dates = (p: Program) => [short('筆試', p.we), short('初試放榜', p.wr), short('口試', p.iv), short('放榜', p.fr)].filter(Boolean).flatMap((x, i) => i ? ['・', x] : [x]);
  const regTo = (p: Program) => { const r = reg[p.c], e = r && pd(r.en); return e ? `報名至 ${md(e)}${tm(r.en) ? ` ${tm(r.en)}` : ''}` : ''; };
  const active = ([['f', '領域'], ['rg', '地區'], ['w', '考試']] as const).filter(([k]) => F[k] !== ALL);
  const nActive = active.length + (q ? 1 : 0);
  const empty = <div class="empty"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M20 20l-4.8-4.8M8 10.5h5" /></svg>
    <p>沒有符合條件的系所</p><button class="btn pri" onClick={() => set({ q: '', f: ALL, rg: ALL, w: ALL })}>清除篩選</button></div>;

  const row = (p: Program) => {
    const r = reg[p.c], rs = r && span(`${r.st} ${r.en}`);
    return <div class="grow" data-f={p.f}>
      <div><div class="meta"><a href={`/s/${p.c}`} style="color:inherit">{p.s}</a>・{p.city}<FieldTag f={p.f} /></div>
        <a class="gname" href={`/p/${p.k}`}>{p.p}</a><div class="gd">{regTo(p) && <><b class="n">{regTo(p)}</b>・</>}{dates(p)}</div></div>
      <div class="gq n">{p.q || '—'}</div>
      <div class="gt" style={{ '--m': mw }}>
        {rs && <i class="rg" style={{ left: `${seasonPos(rs[0])}%`, width: `${Math.max(0.8, seasonPos(rs[1]) - seasonPos(rs[0]))}%` }} title={`報名 ${fspan(`${r.st} ${r.en}`)}`} />}
        <i class="tdy" style={{ left: `${seasonPos(today)}%` }} />
        {at(p.we, 'we', '筆試')}{at(p.wr, 'wr', '初試放榜')}{at(p.iv, 'iv', '口試')}{at(p.fr, 'fr', '放榜')}
      </div>
      <AddRound on={sel.keys.includes(p.k)} name={`${p.s} ${p.p}`} onClick={() => toggleKey(sampleKeys, p.k)} />
    </div>;
  };
  const cell = (lab: string, v: string) => { const s = span(v); return s ? <div><small>{lab}</small><b class={`n${daysBetween(today, s[1]) < 0 ? ' past' : ''}`}>{fspan(v)}</b></div> : null; };
  const card = (p: Program) => {
    const on = sel.keys.includes(p.k);
    return <article class="card" data-f={p.f}>
      <div class="meta">{p.s}・{p.city}<FieldTag f={p.f} /></div>
      <h3><a href={`/p/${p.k}`} style="color:inherit;text-decoration:none">{p.p}</a></h3>
      <div class="meta">名額 <b class="n" style="color:var(--ink);font-size:18px">{p.q || '未載明'}</b>{regTo(p) && <>・<span class="n" style="color:var(--ink)">{regTo(p)}</span></>}</div>
      <div class="dates">{span(p.we) ? cell('筆試', p.we) : <div><small>筆試</small><b class="none">免筆試</b></div>}{cell('初試放榜', p.wr)}{cell('口試', p.iv)}{cell('放榜', p.fr)}</div>
      <button class={`add${on ? ' on' : ''}`} aria-pressed={on} aria-label={`將 ${p.s} ${p.p} ${on ? '移出' : '加入'}我的清單`} onClick={() => toggleKey(sampleKeys, p.k)}>{on ? '✓ 已加入清單' : '＋ 加入清單'}</button>
    </article>;
  };

  return <main class="wrap" id="main">
    <h1>系所列表</h1>
    <p class="lede" role="status">共 {data.P.length} 組，符合條件 <b class="n" style="color:var(--ink);font-size:20px">{ps.length}</b> 組。名額為一般生考試入學名額。{wide ? '各系所排在同一條 11 月至 4 月的時間軸上，便於比較。' : ''}</p>
    <div class="filters">
      <div class="frow">
        <input type="search" id="q" placeholder="搜尋學校、系所、城市" value={F.q} aria-label="搜尋" onInput={e => set({ q: (e.target as HTMLInputElement).value })} />
        <select id="sort" aria-label="排序" value={F.sort} onChange={e => set({ sort: (e.target as HTMLSelectElement).value as Sort })}>
          <option value="we">依筆試日期</option><option value="fr">依放榜日期</option><option value="q">依名額</option><option value="s">依學校</option>
        </select>
        {!wide && <button class="btn ftoggle" aria-expanded={open} onClick={() => setOpen(!open)}>篩選{active.length ? `（${active.length}）` : ''}</button>}
      </div>
      {(wide || open) && <div class="frow">{seg('領域', 'f', FIELDS)}{seg('地區', 'rg', REGIONS)}{seg('考試', 'w', ['有筆試', '免筆試'])}</div>}
      {nActive > 0 && <div class="achips">{q && <button class="achip" onClick={() => set({ q: '' })} aria-label={`清除搜尋「${q}」`}>「{q}」<span aria-hidden="true">×</span></button>}
        {active.map(([k, n]) => <button class="achip" onClick={() => set({ [k]: ALL } as Partial<Filters>)} aria-label={`清除${n}：${F[k]}`}>{n}：{F[k]}<span aria-hidden="true">×</span></button>)}
        <button class="achip clear" onClick={() => set({ q: '', f: ALL, rg: ALL, w: ALL })}>全部清除</button></div>}
      {wide && <>
        <div class="key"><span><i style="width:18px;height:8px;border-radius:4px;background:color-mix(in srgb,var(--amb) 50%,transparent)" />報名期</span><span><i style="width:12px;height:12px;border-radius:3px;background:var(--brand2)" />筆試</span><span><i style="width:3px;height:12px;background:var(--gry)" />初試放榜</span><span><i style="width:10px;height:10px;transform:rotate(45deg);background:var(--tl2)" />口試</span><span><i style="width:11px;height:11px;border-radius:50%;background:var(--ink)" />放榜</span><span><i style="width:2px;height:12px;background:var(--coral)" />今天</span></div>
        <div class="ghead"><span>系所組</span><span style="text-align:right">名額</span>
          <div class="gaxis">{Array.from({ length: 6 }, (_, m) => { const st = new Date(2026, 10 + m, 1); return <span style={{ left: `${seasonPos(st)}%` }}>{st.getMonth() + 1} 月</span>; })}</div><span /></div>
      </>}
    </div>
    {wide ? <div class="gantt">{ps.length ? ps.map(row) : empty}</div> : <div class="cards">{ps.length ? ps.map(card) : empty}</div>}
  </main>;
}

function AddRound({ on, name, onClick }: { on: boolean; name: string; onClick: () => void }) {
  const label = on ? `將 ${name} 移出我的清單` : `將 ${name} 加入我的清單`;
  return <button class={`gadd${on ? ' on' : ''}`} onClick={onClick} aria-pressed={on} aria-label={label} title={on ? '移出我的清單' : '加入我的清單'}>{on ? '✓' : '＋'}</button>;
}
