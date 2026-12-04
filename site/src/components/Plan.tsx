import { useEffect, useMemo, useState } from 'preact/hooks';
import { useSelection, useToday } from '../lib/hooks';
import { readSelection, toggleKey, writeSelection } from '../lib/store';
import { type Data, type Program, EVN, WK, blocks, clashes, daysBetween, md, overlaps, sessionsOf, span, tm, ymd } from '../lib/model';

const KEYRE = /^[a-z]+[0-9a-f]{5}$/;
function sharedKeys(valid: Set<string>): { keys: string[]; sample: boolean } | null {
  if (typeof location === 'undefined') return null;
  const u = new URLSearchParams(location.search);
  const q = u.get('l') || (location.hash.startsWith('#share-') ? location.hash.slice(7) : '');
  if (!q) return null;
  return { keys: q.split('-').filter(k => KEYRE.test(k) && valid.has(k)), sample: u.get('sample') === '1' };
}

export default function Plan({ data, buildDate, sampleKeys, site }: { data: Data; buildDate: string; sampleKeys: string[]; site: string }) {
  const today = useToday(buildDate);
  const valid = useMemo(() => new Set(data.P.map(p => p.k)), [data]);
  const sel = useSelection(sampleKeys, valid);
  const [shared, setShared] = useState<{ keys: string[]; sample: boolean } | null>(null);
  const [msg, setMsg] = useState<{ at: 'share' | 'sub'; text: string } | null>(null);
  useEffect(() => { setShared(sharedKeys(valid)); }, []);
  const sess = useMemo(() => sessionsOf(data), [data]);
  const keys = shared ? shared.keys : sel.keys;
  const ps: Program[] = keys.map(k => data.P.find(p => p.k === k)!).filter(Boolean);
  const byId = Object.fromEntries(data.P.map(p => [p.id, p]));

  const copy = (at: 'share' | 'sub', text: string, ok: string) => {
    const fail = () => setMsg({ at, text: '無法自動複製，請手動選取網址後複製。' });
    try { navigator.clipboard.writeText(text).then(() => setMsg({ at, text: ok }), fail); } catch { fail(); }
  };
  const leave = () => { history.replaceState(null, '', '/plan'); setShared(null); };
  const adopt = (replace: boolean) => { writeSelection(replace ? shared!.keys : [...readSelection(sampleKeys, valid).keys, ...shared!.keys]); leave(); };

  if (!ps.length) return <main class="wrap" id="main"><h1>我的清單</h1>
    <div class="empty"><svg width="160" height="56" viewBox="0 0 160 56" fill="none" aria-hidden="true"><path d="M14 28H146" stroke="currentColor" stroke-width="3" stroke-dasharray="6 7" opacity=".45" />{[14, 47, 80, 113, 146].map((x, i) => <circle cx={x} cy="28" r={i ? 8 : 10} fill={i ? 'var(--soft)' : 'var(--coral)'} stroke={i ? 'currentColor' : 'none'} stroke-width="3" opacity={i ? .6 : 1} />)}</svg>
      <p>尚未加入系所</p><p class="meta" style="font-weight:400">加入系所後，此頁會列出各校筆試時段、檢查跨校撞期，並提供分享與行事曆訂閱。</p>
      <div class="tools" style="justify-content:center"><a class="btn pri" href="/list">瀏覽系所</a><a class="btn" href={`/plan?l=${sampleKeys.join('-')}&sample=1`}>查看撞期範例</a></div></div></main>;

  const cl = clashes(ps, sess);
  const firm = cl.filter(c => !c.unknown), maybe = cl.filter(c => c.unknown);
  const bl = ps.flatMap(p => blocks(p, sess[p.id]));
  const days = [...new Set(bl.map(b => b.d))].sort();
  const pos = (m: number) => Math.max(0, Math.min(100, (m - 480) / 720 * 100));
  const axis = <div class="axis">{[8, 10, 12, 14, 16, 18, 20].map(h => <span style={{ left: `${pos(h * 60)}%` }}>{h}</span>)}</div>;

  // Every dated step for the listed programs: school-wide deadlines once per school, then each program's milestones.
  type Item = { s: [Date, Date]; l: string; who: string; sub: string; iv?: boolean };
  const items: Item[] = [];
  const push = (v: string, it: Omit<Item, 's'>) => { const s = span(v); if (s) items.push({ s, ...it }); };
  for (const c of [...new Set(ps.map(p => p.c))]) {
    const names = ps.filter(p => p.c === c);
    for (const d of data.D.filter(d => d.c === c)) push(d.en, { l: `${EVN[d.ev]}${tm(d.en) ? ` ${tm(d.en)}` : ''}`, who: d.s, sub: names.length > 1 ? `${names.length} 組共用` : names[0].p });
  }
  for (const p of ps) { push(p.wr, { l: '初試放榜／口試名單', who: p.s, sub: p.p }); push(p.iv, { l: '口試', who: p.s, sub: p.p, iv: true }); push(p.fr, { l: '放榜', who: p.s, sub: p.p }); }
  items.sort((a, b) => +a.s[0] - +b.s[0]);
  const ivDay: Record<string, number> = {};
  for (const a of items) if (a.iv && +a.s[0] === +a.s[1]) ivDay[ymd(a.s[0])] = (ivDay[ymd(a.s[0])] || 0) + 1;
  const upcoming = items.filter(a => daysBetween(today, a.s[1]) >= 0), past = items.filter(a => daysBetween(today, a.s[1]) < 0);
  const ks = keys.join('-');
  const shareUrl = `${site}/plan?l=${ks}`;
  const subUrl = `${site}/ics?l=${ks}`;
  const wc = subUrl.replace(/^https?:/, 'webcal:');
  const row = (a: Item) => { const one = +a.s[0] === +a.s[1];
    return <div class="hang"><span class="d n">{one ? md(a.s[0]) : `${md(a.s[0])}–${md(a.s[1])}`}<small>{one ? `週${WK[a.s[0].getDay()]}` : ''}</small></span>
      <span class="t">{a.who} {a.l}<small>{a.sub}</small></span>
      {a.iv && one && ivDay[ymd(a.s[0])] > 1 ? <span class="badge b-or">口試同日</span> : null}</div>; };

  return <main class="wrap" id="main">
    {shared && <div class="tile banner">
      <b>{shared.sample ? `撞期範例（${ps.length} 組）` : `分享的清單（${ps.length} 組）`}</b>
      <p class="meta" style="margin:4px 0 0">{shared.sample ? '以四個系所組示範撞期檢查。可採用作為起點，或返回自己的清單。' : '此清單來自分享網址。採用會取代目前的清單，也可以合併。'}</p>
      <div class="tools"><button class="btn pri" onClick={() => adopt(true)}>採用這份清單</button>{sel.keys.length > 0 && <button class="btn" onClick={() => adopt(false)}>合併到我的清單</button>}
        <a class="btn" href="/plan" onClick={e => { e.preventDefault(); leave(); }}>返回我的清單（{sel.keys.length} 組）</a></div></div>}
    <div class="plan-head">
      <h1>{shared ? (shared.sample ? '撞期範例' : '分享的清單') : '我的清單'}</h1>
      <div class="tools" style="margin:0"><a class="btn" href="#share">分享</a><a class="btn" href="#subscribe">訂閱行事曆</a></div>
    </div>
    <div class={`csum${firm.length ? ' bad' : ''}`} role="status">
      <div><b class="n">{firm.length}</b><span>確認撞期</span></div>
      <div><b class="n">{maybe.length}</b><span>可能撞期<span class="wide-only">（時段未公告）</span></span></div>
      <div><b class="n">{ps.length}</b><span>系所組</span></div>
    </div>
    <div class="planx">
      <div class="a-list">
        <h2>清單</h2>
        <ul class="mine">{ps.map(p => <li>
          <a class="link" href={`/p/${p.k}`} style="color:inherit;text-decoration:none">{p.s}・{p.p}</a>
          {!shared && <button class="btn" onClick={() => toggleKey(sampleKeys, p.k)} aria-label={`將 ${p.s} ${p.p} 移出清單`}>移除</button>}</li>)}</ul>
        {!shared && <div class="tools"><a class="btn" href="/list">加入其他系所</a></div>}
        {!shared && <p class="meta">清單只儲存在此瀏覽器，不需註冊。</p>}
      </div>
      <div class="a-main">
        {cl.length > 0 && <section class="sec"><h2>撞期明細</h2>
          {cl.map(c => { const [a, b] = c.ids.map(i => byId[i]); const D0 = new Date(c.d + 'T00:00:00');
            return <div class={`clash${c.unknown ? ' maybe' : ''}`}>
              <div class="ch"><span class="n">{md(D0)}</span>（{WK[D0.getDay()]}）<b>{a.s} × {b.s}</b><span class={`badge ${c.unknown ? 'b-or' : 'b-red'}`}>{c.unknown ? '可能撞期' : '確認撞期'}</span></div>
              <div class="meta">{a.p}<br />{b.p}</div>
              {c.unknown ? <p class="meta" style="margin:6px 0 0">其中一校尚未公告各科時段，公告後會更新。</p>
                : <ul class="segs">{c.segs.map(s => <li class="n">{s}</li>)}</ul>}
              {a.city !== b.city && <p class="meta" style="margin:6px 0 0">考場分別位於{a.city}、{b.city}。</p>}
            </div>; })}
        </section>}
        <section class="sec"><h2>筆試時段</h2>
          {days.length ? days.map(d => {
            const D0 = new Date(d + 'T00:00:00'), ids = [...new Set(bl.filter(b => b.d === d).map(b => b.id))], n = daysBetween(today, D0);
            return <div class="board"><div class="d n">{md(D0)}<small>週{WK[D0.getDay()]}・{n >= 0 ? `${n} 天後` : '已結束'}</small></div><div>{axis}
              {ids.map(id => { const p = byId[id], bs = bl.filter(b => b.d === d && b.id === id);
                return <div class="row"><div class="who">{p.s}・{p.p} <span class="meta">{p.city}</span></div>
                  <div class="track">{bs.map((b, i) => <div class={`blk${b.u ? ' u' : bl.some(o => overlaps(o, b)) ? ' x' : ''}`} style={{ left: `${pos(b.a)}%`, width: `${pos(b.b) - pos(b.a)}%` }} title={`${b.ta ? `${b.ta}–${b.tb} ` : ''}${b.sj}`}><span class="full">{b.sj}</span><span class="short n">{b.u ? '?' : i + 1}</span></div>)}</div>
                  <ol class="subj">{bs.map((b, i) => <li>{b.u ? '各科時段尚未公告' : <><span class="short n">{i + 1}</span><span class="n">{b.ta}–{b.tb}</span> {b.sj}</>}</li>)}</ol></div>; })}
            </div></div>;
          }) : <p>清單中的系所都不考筆試。</p>}
        </section>
        <section class="sec"><h2>其他日期</h2>
          {upcoming.map(row)}
          {past.length > 0 && <details class="pastd"><summary>已結束的項目（{past.length}）</summary>{past.map(row)}</details>}
        </section>
      </div>
      <div class="a-tools">
        <section class="tile" id="share"><h2>分享清單</h2><p class="meta" style="margin-top:0">開啟此網址即可看到同一份清單與撞期結果，可傳給他人或在其他裝置使用。網址只包含系所代碼。</p>
          <input type="text" readOnly class="url" value={shareUrl} aria-label="分享網址" onFocus={e => (e.target as HTMLInputElement).select()} />
          <div class="tools"><button class="btn pri" onClick={() => copy('share', shareUrl, '已複製分享網址。')}>複製分享網址</button></div>
          {msg?.at === 'share' && <p class="meta" role="status">{msg.text}</p>}</section>
        <section class="tile" id="subscribe"><h2>訂閱行事曆</h2>
          <p class="meta" style="margin-top:0">簡章更正會自動同步（約 12–24 小時）。報名截止前 3 天、筆試與口試前 2 天提醒。</p>
          <input type="text" readOnly class="url" value={subUrl} aria-label="訂閱網址" onFocus={e => (e.target as HTMLInputElement).select()} />
          <div class="tools"><button class="btn pri" onClick={() => copy('sub', subUrl, '已複製訂閱網址，請貼到行事曆的「新增訂閱」。')}>複製訂閱網址</button>
            <a class="btn" href={wc}>Apple 行事曆</a>
            <a class="btn" href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(wc)}`} target="_blank" rel="noopener">Google 日曆</a>
            <a class="btn" href={`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(subUrl)}&name=${encodeURIComponent('碩士班考試日程')}`} target="_blank" rel="noopener">Outlook</a></div>
          {msg?.at === 'sub' && <p class="meta" role="status">{msg.text}</p>}
          <p class="meta">Google 日曆的訂閱不會帶入提醒，請在該日曆設定預設通知。清單變更後需重新訂閱。</p>
          <p class="meta" style="margin-bottom:0">不需要自動同步時，可<a href={`${subUrl}&download=1`} download="grad-admission-116.ics">下載一次性的 .ics 檔</a>，之後的更正不會更新。</p></section>
      </div>
    </div>
  </main>;
}
