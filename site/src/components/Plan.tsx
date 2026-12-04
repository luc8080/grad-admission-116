import { useEffect, useMemo, useState } from 'preact/hooks';
import { useSelection, useToday } from '../lib/hooks';
import { readSelection, toggleKey, writeSelection } from '../lib/store';
import { type Data, type Program, WK, blocks, clashes, daysBetween, md, overlaps, registrationOf, sessionsOf, span, tm, ymd } from '../lib/model';

const KEYRE = /^[a-z]+[0-9a-f]{5}$/;
function sharedKeys(valid: Set<string>): string[] | null {
  if (typeof location === 'undefined') return null;
  const q = new URLSearchParams(location.search).get('l') || (location.hash.startsWith('#share-') ? location.hash.slice(7) : '');
  if (!q) return null;
  return q.split('-').filter(k => KEYRE.test(k) && valid.has(k));
}

export default function Plan({ data, buildDate, sampleKeys, site }: { data: Data; buildDate: string; sampleKeys: string[]; site: string }) {
  const today = useToday(buildDate);
  const valid = useMemo(() => new Set(data.P.map(p => p.k)), [data]);
  const sel = useSelection(sampleKeys, valid);
  const [shared, setShared] = useState<string[] | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { setShared(sharedKeys(valid)); }, []);
  const sess = useMemo(() => sessionsOf(data), [data]);
  const reg = registrationOf(data);
  const keys = shared || sel.keys;
  const ps: Program[] = keys.map(k => data.P.find(p => p.k === k)!).filter(Boolean);
  const byId = Object.fromEntries(data.P.map(p => [p.id, p]));

  const copy = (text: string, ok: string) => {
    const fail = () => setMsg('無法自動複製，請手動選取上方網址複製。');
    try { navigator.clipboard.writeText(text).then(() => setMsg(ok), fail); } catch { fail(); }
  };
  const adopt = (replace: boolean) => {
    writeSelection(replace ? shared! : [...readSelection(sampleKeys, valid).keys, ...shared!]);
    history.replaceState(null, '', '/plan'); setShared(null);
  };

  if (!ps.length) return <main class="wrap" id="main"><h1>我的清單</h1>
    <div class="empty"><svg width="160" height="56" viewBox="0 0 160 56" fill="none" aria-hidden="true"><path d="M14 28H146" stroke="currentColor" stroke-width="3" stroke-dasharray="6 7" opacity=".45" />{[14, 47, 80, 113, 146].map((x, i) => <circle cx={x} cy="28" r={i ? 8 : 10} fill={i ? 'var(--soft)' : 'var(--coral)'} stroke={i ? 'currentColor' : 'none'} stroke-width="3" opacity={i ? .6 : 1} />)}</svg>
      <p>還沒有加入任何系所</p><p class="meta" style="font-weight:400">挑幾個想考的系所，這裡會排出你的考季路線、檢查跨校撞期。</p><a class="btn pri" href="/list">到系所列表挑選</a></div></main>;

  const cl = clashes(ps, sess);
  const bl = ps.flatMap(p => blocks(p, sess[p.id]));
  const days = [...new Set(bl.map(b => b.d))].sort();
  const pos = (m: number) => Math.max(0, Math.min(100, (m - 480) / 720 * 100));
  const axis = <div class="axis">{[8, 10, 12, 14, 16, 18, 20].map(h => <span style={{ left: `${pos(h * 60)}%` }}>{h}</span>)}</div>;
  const agenda = ps.flatMap(p => {
    const r: { s: [Date, Date]; l: string; p: Program }[] = [];
    const push = (v: string, l: string) => { const s = span(v); if (s) r.push({ s, l, p }); };
    if (reg[p.c]) push(reg[p.c].en, `報名截止 ${tm(reg[p.c].en)}`);
    push(p.wr, '初試放榜／口試名單'); push(p.iv, '口試'); push(p.fr, '放榜');
    return r;
  }).sort((a, b) => +a.s[0] - +b.s[0]);
  const ivDay: Record<string, number> = {};
  for (const a of agenda) if (a.l === '口試' && +a.s[0] === +a.s[1]) ivDay[ymd(a.s[0])] = (ivDay[ymd(a.s[0])] || 0) + 1;
  const ks = keys.join('-');
  const shareUrl = `${site}/plan?l=${ks}`;
  const subUrl = `${site}/ics?l=${ks}`;
  const wc = subUrl.replace(/^https?:/, 'webcal:');

  return <main class="wrap" id="main">
    {shared && <div class="tile" style="margin:8px 0 20px"><b>這是別人分享給你的清單（{ps.length} 組）</b>
      <div class="tools"><button class="btn pri" onClick={() => adopt(true)}>改用這份清單</button><button class="btn" onClick={() => adopt(false)}>合併到我的清單</button>
        <a class="btn" href="/plan" onClick={e => { e.preventDefault(); history.replaceState(null, '', '/plan'); setShared(null); }}>看我自己的清單</a></div>
      <p class="meta" style="margin:10px 0 0">「改用」會取代你目前的清單（{sel.keys.length} 組）。</p></div>}
    <h1>{shared ? '分享的清單' : '我的清單'}</h1>
    <div class="planx">
      <div class="a-list">
        <p class="lede">{shared ? '這份清單的撞期與日程。' : sel.sample ? '這是範例清單，加入或移除任一系所後會改成你自己的清單（只存在這個瀏覽器）。' : '清單只存在這個瀏覽器，不需註冊。'}</p>
        <ul class="mine" style="border-bottom:1px solid var(--line)">{ps.map(p => <li>
          <a class="link" href={`/p/${p.k}`} style="color:inherit;text-decoration:none">{p.s}・{p.p}</a>
          {!shared && <button class="btn" onClick={() => toggleKey(sampleKeys, p.k)}>移除</button>}</li>)}</ul>
        {!shared && <div class="tools"><a class="btn" href="/list">＋ 加入更多系所</a></div>}
      </div>
      <div class="a-main">
        <section class="sec"><h2>{cl.length ? <span style="color:var(--red)">{cl.length} 處撞期</span> : '筆試沒有撞期'}</h2>
          {cl.map(c => { const [a, b] = c.ids.map(i => byId[i]); const D0 = new Date(c.d + 'T00:00:00');
            return <div class="clash"><span class="n">{md(D0)}</span><div><b>{a.s}・{a.p} × {b.s}・{b.p}</b>
              <div class="meta">週{WK[D0.getDay()]}・{c.unknown ? '其中一方時段尚未公告，可能撞期' : c.segs.join('；')}{a.city !== b.city ? `；兩校在${a.city}、${b.city}` : ''}</div></div></div>; })}
        </section>
        <section class="sec"><h2>筆試日程</h2>
          {days.length ? days.map(d => {
            const D0 = new Date(d + 'T00:00:00'), ids = [...new Set(bl.filter(b => b.d === d).map(b => b.id))], n = daysBetween(today, D0);
            return <div class="board"><div class="d n">{md(D0)}<small>週{WK[D0.getDay()]}・{n >= 0 ? `${n} 天後` : '已過'}</small></div><div>{axis}
              {ids.map(id => { const p = byId[id], bs = bl.filter(b => b.d === d && b.id === id);
                return <div class="row"><div class="who">{p.s}・{p.p} <span class="meta">{p.city}</span></div>
                  <div class="track">{bs.map(b => <div class={`blk${b.u ? ' u' : bl.some(o => overlaps(o, b)) ? ' x' : ''}`} style={{ left: `${pos(b.a)}%`, width: `${pos(b.b) - pos(b.a)}%` }} title={`${b.ta ? `${b.ta}–${b.tb} ` : ''}${b.sj}`}>{b.sj}</div>)}</div>
                  <div class="subj">{bs.map((b, i) => <>{i ? '　' : ''}{b.u ? '各科時段尚未公告' : <><span class="n">{b.ta}</span> {b.sj}</>}</>)}</div></div>; })}
            </div></div>;
          }) : <p>清單中的系所都不考筆試。</p>}
        </section>
        <section class="sec"><h2>其他重要日期</h2>
          {agenda.map(a => { const one = +a.s[0] === +a.s[1];
            return <div class="hang"><span class="d n">{one ? md(a.s[0]) : `${md(a.s[0])}–${md(a.s[1])}`}<small>{one ? `週${WK[a.s[0].getDay()]}` : ''}</small></span>
              <span class="t">{a.p.s} {a.l}<small>{a.p.p}</small></span>
              {a.l === '口試' && one && ivDay[ymd(a.s[0])] > 1 ? <span class="badge b-red">口試同日</span> : daysBetween(today, a.s[1]) < 0 ? <span class="badge b-mut">已過</span> : null}</div>; })}
        </section>
      </div>
      <div class="a-tools">
        <section class="tile"><h2>分享清單</h2><p class="meta" style="margin-top:0">傳給同學或家長，或在另一台裝置打開，就能看到同一份清單和撞期。網址只包含系所代碼。</p>
          <input type="text" readOnly class="url" value={shareUrl} aria-label="分享網址" onFocus={e => (e.target as HTMLInputElement).select()} />
          <div class="tools"><button class="btn pri" onClick={() => copy(shareUrl, '已複製分享網址。')}>複製分享網址</button></div></section>
        <section class="tile"><h2>訂閱行事曆</h2>
          <input type="text" readOnly class="url" value={subUrl} aria-label="訂閱網址" onFocus={e => (e.target as HTMLInputElement).select()} />
          <div class="tools"><button class="btn pri" onClick={() => copy(subUrl, '已複製訂閱網址，貼到行事曆的「新增訂閱」即可。')}>複製訂閱網址</button>
            <a class="btn" href={wc}>Apple 行事曆</a>
            <a class="btn" href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(wc)}`} target="_blank" rel="noopener">Google 日曆</a>
            <a class="btn" href={`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(subUrl)}&name=${encodeURIComponent('我的碩士班考試')}`} target="_blank" rel="noopener">Outlook</a>
            <a class="btn" href={`${subUrl}&download=1`} download="grad-admission-116.ics">下載 .ics</a></div>
          <p class="meta">簡章更正會自動同步（約 12–24 小時）。報名截止前 3 天、筆試與口試前 2 天提醒；Google 日曆的訂閱不帶入提醒，請在該日曆設定預設通知。清單改變後要重新訂閱。</p></section>
        <p class="meta" role="status" style="margin:0">{msg}</p>
      </div>
    </div>
  </main>;
}

