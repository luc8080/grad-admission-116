import { useEffect, useState } from 'preact/hooks';
import { useNow, useSelection, useToday } from '../lib/hooks';
import { toggleWithToast } from '../lib/toast';
import { FieldTag, ProgramName } from './Visual';
import { type Data, type Program, FIELDS, REGIONS, daysBetween, deadlineEnd, matches, fspan, md, pd, phaseOf, regState, registrationOf, seasonDays, seasonPos, span, tm } from '../lib/model';

type Sort = 'reg' | 'we' | 'fr' | 'q' | 's';
const SORTS: Sort[] = ['reg', 'we', 'fr', 'q', 's'];
interface Filters { q: string; f: string; rg: string; w: string; b: string; o: string; r: string; sort: Sort }
const OPEN = ['尚可報名'];
const RECS = ['免推薦信', '需推薦信'];
const BGS = ['不限科系', '入學後補修', '報考前有條件'];
const ALL = '全部';

function readFilters(def: Sort): Filters {
  const u = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
  const pick = (k: string, ok: string[]) => (ok.includes(u.get(k) || '') ? u.get(k)! : ALL);
  return { q: u.get('q') || '', f: pick('f', FIELDS), rg: pick('rg', REGIONS), w: pick('w', ['有筆試', '免筆試']), b: pick('b', BGS), o: pick('o', OPEN), r: pick('r', RECS), sort: (SORTS.includes(u.get('sort') as Sort) ? u.get('sort') : def) as Sort };
}
// Chips and the sort add a history entry, so Back undoes the last filter; typing in the search box replaces it.
function writeFilters(F: Filters, def: Sort, push: boolean) {
  const u = new URLSearchParams();
  if (F.q) u.set('q', F.q);
  if (F.f !== ALL) u.set('f', F.f);
  if (F.rg !== ALL) u.set('rg', F.rg);
  if (F.w !== ALL) u.set('w', F.w);
  if (F.b !== ALL) u.set('b', F.b);
  if (F.o !== ALL) u.set('o', F.o);
  if (F.r !== ALL) u.set('r', F.r);
  if (F.sort !== def) u.set('sort', F.sort);
  const qs = u.toString() ? `?${u}` : '';
  if (qs === location.search) return;
  history[push ? 'pushState' : 'replaceState'](null, '', qs || location.pathname);
}
export default function List({ data, buildDate, sampleKeys, bg = {}, apps = {} }: { data: Data; buildDate: string; sampleKeys: string[]; bg?: Record<string, string>; apps?: Record<string, [string, number]> }) {
  const clock = useNow(buildDate);
  const today = useToday(buildDate);
  const sel = useSelection(sampleKeys);
  const [F, setF] = useState<Filters>({ q: '', f: ALL, rg: ALL, w: ALL, b: ALL, o: ALL, r: ALL, sort: 'we' });
  const [open, setOpen] = useState(false);
  // Registration cutoffs compare to the minute, on a clock that keeps running while the page stays open.
  const now = +clock;
  // While registration is open the default order is by registration cutoff, as the home page links it.
  const def: Sort = phaseOf(data, new Date(now)).phase === 'reg' ? 'reg' : 'we';
  useEffect(() => {
    setF(readFilters(def));
    const back = () => setF(readFilters(def));
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, [def]);
  const set = (patch: Partial<Filters>, push = true) => { const n = { ...F, ...patch }; setF(n); writeFilters(n, def, push); };
  const reg = registrationOf(data);
  const regEnd = (p: Program) => { const r = reg[p.c]; return r ? deadlineEnd(r.en) : null; };
  // 尚可報名 keeps groups whose window has not opened yet (銘傳 1/6), but each row says which it is.
  const rs = (p: Program) => regState(reg[p.c], new Date(now));
  const isOpen = (p: Program) => { const s = rs(p); return s === 'open' || s === 'soon'; };
  const q = F.q.trim();
  const ps = data.P.filter(p => (F.f === ALL || p.f === F.f) && (F.rg === ALL || p.rg === F.rg) && (F.w === ALL || (F.w === '有筆試') === !!span(p.we)) && (F.b === ALL || bg[p.k] === F.b) && (F.o === ALL || isOpen(p)) && (F.r === ALL || (F.r === '需推薦信') === (data.L?.[p.k]?.req === '必繳')) && matches(p, q));
  const far = new Date(2099, 0);
  const sk: Record<Sort, (p: Program) => Date | number | string> = { reg: p => { const e = regEnd(p); return e ? (isOpen(p) ? +e : 1e15 + +e) : 2e15; }, we: p => span(p.we)?.[0] || far, fr: p => span(p.fr)?.[0] || far, q: p => -(parseInt(p.q.replace(/\D/g, '')) || 0), s: p => p.c };
  ps.sort((x, y) => { const a = sk[F.sort](x), b = sk[F.sort](y); return a < b ? -1 : a > b ? 1 : 0; });

  const seg = (name: string, key: 'f' | 'rg' | 'w' | 'b' | 'o' | 'r', opts: string[]) => (
    <div class="seg" role="group" aria-label={name}>{[ALL, ...opts].map(o =>
      <button class="chip" aria-pressed={F[key] === o} onClick={() => set({ [key]: o } as Partial<Filters>)}>{o === ALL ? (key === 'o' ? '含已截止' : ALL + name) : o}</button>)}</div>);
  const N = seasonDays();
  const monthStarts = Array.from({ length: 6 }, (_, m) => new Date(2026, 10 + m, 1));
  const at = (v: string, cls: string, t: string) => {
    const s = span(v); if (!s) return null;
    const style: Record<string, string> = { left: `${seasonPos(s[0])}%` };
    if (cls === 'we') style.width = `${Math.max(0.8, seasonPos(s[1]) - seasonPos(s[0]) + 100 / N)}%`;
    return <i class={cls} style={style} title={`${t} ${fspan(v)}`} />;
  };
  const short = (l: string, v: string) => span(v) ? <span>{l} <b class="n">{fspan(v)}</b></span> : null;
  const dates = (p: Program) => [short('筆試', p.we), short('初試放榜', p.wr), short('口試', p.iv), short('放榜', p.fr)].filter(Boolean).flatMap((x, i) => i ? ['，', x] : [x]);
  const regTo = (p: Program) => {
    const r = reg[p.c], e = r && pd(r.en), s = rs(p); if (!e) return '';
    if (s === 'soon') { const st = pd(r.st)!; return `${md(st)}${tm(r.st) ? ` ${tm(r.st)}` : ''} 起開放報名`; }
    return `${s === 'open' ? '報名至' : '報名已於'} ${md(e)}${tm(r.en) ? ` ${tm(r.en)}` : ''}${s === 'open' ? '' : ' 截止'}`;
  };
  const active = ([['f', '領域'], ['rg', '地區'], ['w', '考試'], ['b', '背景要求'], ['o', '報名'], ['r', '推薦信']] as const).filter(([k]) => F[k] !== ALL);
  const nActive = active.length + (q ? 1 : 0);
  const empty = <div class="empty"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M20 20l-4.8-4.8M8 10.5h5" /></svg>
    <p>沒有符合條件的系所</p><button class="btn pri" onClick={() => set({ q: '', f: ALL, rg: ALL, w: ALL, b: ALL, o: ALL, r: ALL })}>清除篩選</button></div>;

  const cell = (lab: string, v: string) => { const s = span(v); return s ? <div><small>{lab}</small><b class={`n${daysBetween(today, s[1]) < 0 ? ' past' : ''}`}>{fspan(v)}</b></div> : null; };
  // One element per program; CSS lays it out as a timeline row (wide) or a card (narrow), so nothing re-renders on resize.
  const item = (p: Program) => {
    const r = reg[p.c], rs = r && span(`${r.st} ${r.en}`), on = sel.keys.includes(p.k), name = `${p.s} ${p.p}`;
    return <article class="item" data-f={p.f}>
      <div class="i-info">
        <div class="meta"><a href={`/s/${p.c}`} style="color:inherit">{p.s}</a> {p.city}<FieldTag f={p.f} /></div>
        <h3 class="gname"><a href={`/p/${p.k}`}><ProgramName name={p.p} /></a></h3>
        <div class="gd">{regTo(p) && <><b class="n">{regTo(p)}</b>，</>}{dates(p)}</div>
        <div class="i-sub meta">名額 <b class="n">{p.q || '未載明'}</b>{regTo(p) && <>，<span class="n">{regTo(p)}</span></>}{apps[p.k] && <span class="i-apps">{apps[p.k][0]} 學年度報名 <b class="n">{apps[p.k][1]}</b> 人</span>}</div>
        <div class="dates">{span(p.we) ? cell('筆試', p.we) : <div><small>筆試</small><b class="none">免筆試</b></div>}{cell('初試放榜', p.wr)}{cell('口試', p.iv)}{cell('放榜', p.fr)}</div>
      </div>
      <div class="gq n" aria-label={`名額 ${p.q || '未載明'}`}>{p.q || '—'}</div>
      <div class="gt" aria-hidden="true">
        {monthStarts.slice(1).map(m => <i class="ml" style={{ left: `${seasonPos(m)}%` }} />)}
        {rs && <i class="rg" style={{ left: `${seasonPos(rs[0])}%`, width: `${Math.max(0.8, seasonPos(rs[1]) - seasonPos(rs[0]))}%` }} title={`報名 ${fspan(`${r.st} ${r.en}`)}`} />}
        <i class="tdy" style={{ left: `${seasonPos(today)}%` }} />
        {at(p.we, 'we', '筆試')}{at(p.wr, 'wr', '初試放榜')}{at(p.iv, 'iv', '口試')}{at(p.fr, 'fr', '放榜')}
      </div>
      <button class={`iadd${on ? ' on' : ''}`} aria-pressed={on} aria-label={`將 ${name} ${on ? '移出' : '加入'}我的清單`} title={on ? '移出我的清單' : '加入我的清單'} onClick={() => toggleWithToast(sampleKeys, p.k, name)}>
        <span class="ic" aria-hidden="true">{on ? '✓' : '＋'}</span><span class="tx">{on ? '已加入清單' : '加入清單'}</span></button>
    </article>;
  };

  return <main class="wrap" id="main">
    <h1>系所列表</h1>
    <p class="lede"><span role="status">共 {data.P.length} 組，符合條件 <b class="n" style="color:var(--ink);font-size:20px">{ps.length}</b> 組。名額為一般生名額。</span>
      {sel.keys.length >= 2 && <a class="cmp-mine" href={`/compare#l=${sel.keys.slice(0, 4).join('-')}`}>比較清單裡的 {Math.min(sel.keys.length, 4)} 組</a>}</p>
    <div class="filters">
      <div class="frow">
        <input type="search" id="q" placeholder="搜尋學校、系所、城市" value={F.q} aria-label="搜尋" onInput={e => set({ q: (e.target as HTMLInputElement).value }, false)} />
        <select id="sort" aria-label="排序" value={F.sort} onChange={e => set({ sort: (e.target as HTMLSelectElement).value as Sort })}>
          <option value="reg">依報名截止</option><option value="we">依筆試日期</option><option value="fr">依放榜日期</option><option value="q">依名額</option><option value="s">依學校</option>
        </select>
        <button class="btn ftoggle" aria-expanded={open} aria-controls="fpanel" onClick={() => setOpen(!open)}>篩選{active.length ? `（${active.length}）` : ''}</button>
      </div>
      <div class={`frow fpanel${open ? ' open' : ''}`} id="fpanel">{seg('報名', 'o', OPEN)}{seg('領域', 'f', FIELDS)}{seg('地區', 'rg', REGIONS)}{seg('考試', 'w', ['有筆試', '免筆試'])}{Object.keys(bg).length > 0 && seg('背景要求', 'b', BGS)}{data.L && Object.keys(data.L).length > 0 && seg('推薦信', 'r', RECS)}</div>
      {nActive > 0 && <div class="achips">{q && <button class="achip" onClick={() => set({ q: '' })} aria-label={`清除搜尋「${q}」`}>「{q}」<span aria-hidden="true">×</span></button>}
        {active.map(([k, n]) => <button class="achip" onClick={() => set({ [k]: ALL } as Partial<Filters>)} aria-label={`清除${n}：${F[k]}`}>{n}：{F[k]}<span aria-hidden="true">×</span></button>)}
        <button class="achip clear" onClick={() => set({ q: '', f: ALL, rg: ALL, w: ALL, b: ALL, o: ALL, r: ALL })}>全部清除</button></div>}
      <div class="key wide-list" aria-hidden="true"><span><i class="k-rg" />報名期</span><span><i class="k-we" />筆試</span><span><i class="k-wr" />初試放榜</span><span><i class="k-iv" />口試</span><span><i class="k-fr" />放榜</span><span><i class="k-td" />今天</span></div>
      <div class="ghead wide-list" aria-hidden="true"><span>系所組</span><span style="text-align:right">名額</span>
        <div class="gaxis">{monthStarts.map(st => <span style={{ left: `${seasonPos(st)}%` }}>{st.getMonth() + 1} 月</span>)}</div><span /></div>
    </div>
    <div class="items">{ps.length ? ps.map(item) : empty}</div>
  </main>;
}
