import { useMemo, useRef, useState } from 'preact/hooks';
import { useNow, useSelection, useStatus, useToday } from '../lib/hooks';
import {
  type Data, EVN, FIELDS, SEASON_END, SEASON_START, WK, clashes, daysBetween, md, phaseOf, unpubNote,
  type Upcoming, sessionsOf, span, tm, upcomingEvents, wk, ymd,
} from '../lib/model';
import { Route, stationsOf } from './Visual';
import { dueTime, nextOf, tasksOf, useDone } from '../lib/progress';

type EvType = 'rg' | 'we' | 'iv' | 'rs';
const TYN: Record<EvType, string> = { we: '筆試', iv: '口試', rs: '放榜', rg: '報名截止' };

function seasonEvents(data: Data) {
  const by: Record<string, { type: EvType; label: string; s: string }[]> = {};
  const push = (d: Date, e: { type: EvType; label: string; s: string }) => (by[ymd(d)] ||= []).push(e);
  for (const p of data.P) {
    const add = (v: string, type: EvType, label: string, maxLen: number) => {
      const s = span(v);
      if (!s || daysBetween(s[0], s[1]) > maxLen) return;
      for (let d = new Date(s[0]); d <= s[1]; d.setDate(d.getDate() + 1)) push(d, { type, label, s: p.s });
    };
    add(p.we, 'we', '筆試', 3); add(p.iv, 'iv', '口試', 3); add(p.wr, 'rs', '初試放榜', 0); add(p.fr, 'rs', '放榜', 0);
  }
  for (const d of data.D) if (d.ev === 'registration') { const e = span(d.en)?.[0]; if (e) push(e, { type: 'rg', label: '報名截止', s: d.s }); }
  return by;
}

export default function Home({ data, buildDate, sampleKeys }: { data: Data; buildDate: string; sampleKeys: string[] }) {
  const today = useToday(buildDate);
  const now = useNow(buildDate);
  const sel = useSelection(sampleKeys);
  const done = useDone();
  const by = useMemo(() => seasonEvents(data), [data]);
  const sess = useMemo(() => sessionsOf(data), [data]);
  const days = useMemo(() => { const out: Date[] = []; for (let d = new Date(SEASON_START); d <= SEASON_END; d.setDate(d.getDate() + 1)) out.push(new Date(d)); return out; }, []);
  const [picked, setPicked] = useState<number | null>(null);
  const defIdx = Math.max(0, days.findIndex(d => d >= today && by[ymd(d)]));
  const idx = picked ?? defIdx;
  const pickedDate = days[idx];

  const mine = data.P.filter(p => sel.keys.includes(p.k));
  const nLetters = Object.values(data.L || {}).filter(l => l.req === '必繳').length;
  const cl = clashes(mine, sess);
  const ph = phaseOf(data, now);
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const onMine = mine.length > 0 && scope === 'mine';
  const myUp = useMemo(() => mine.length ? upcomingEvents(data, now, new Set(mine.map(p => p.k))) : [], [data, now, sel.keys.join()]);
  const allUp = useMemo(() => upcomingEvents(data, now), [data, now]);
  // The countdown shows the next thing to act on (a cutoff, a ticket to print, an exam), not a result to wait for.
  const act = (u: Upcoming) => u.kind === 'deadline' || u.kind === 'ticket' || u.kind === 'exam';
  // HOME-01: the countdown picks something starting today or later; a window already open (e.g. ticket printing) never shows negative days.
  const ahead = (u: Upcoming) => act(u) && daysBetween(today, u.day) >= 0;
  const nx = myUp.find(ahead) || allUp.find(ahead);
  // One row per school and day: a school's registration, payment and upload cutoffs on the same day read as one errand.
  const dlg: { e: Date; c: string; s: string; items: Upcoming[] }[] = [];
  // Ticket windows already open fold into one 進行中 row at the top, so they don't push the dated items off the list.
  const upList = onMine ? myUp : allUp;
  const openTickets = upList.filter(d => d.kind === 'ticket' && daysBetween(today, d.day) < 0);
  for (const d of upList) { if (openTickets.includes(d)) continue; const g = dlg.find(g => ymd(g.e) === ymd(d.day) && g.c === d.c); if (g) g.items.push(d); else dlg.push({ e: d.day, c: d.c, s: d.s, items: [d] }); }
  const dl = dlg.slice(0, openTickets.length ? 5 : 6);
  const status = useStatus();
  const tasks = tasksOf(data, mine, {}, status);
  const nDone = tasks.filter(t => done.has(t.id)).length;
  const nextTask = nextOf(tasks, now, t => done.has(t.id));
  const nextExam = mine.map(p => ({ p, s: span(p.we) })).filter(x => x.s && daysBetween(today, x.s[0]) >= 0).sort((a, b) => +a.s![0] - +b.s![0])[0];
  const grp: Record<string, { s: string; label: string; n: number }> = {};
  for (const e of by[ymd(pickedDate)] || []) (grp[e.type + e.s] ||= { s: e.s, label: e.label, n: 0 }).n++;
  const badge = (n: number) => n === 0 ? <span class="badge b-red">今天截止</span> : n <= 3 ? <span class="badge b-red">剩 {n} 天</span> : n <= 14 ? <span class="badge b-or">剩 {n} 天</span> : <span class="badge b-mut">{n} 天後</span>;
  const soon = (n: number) => <span class="badge b-mut">{n < 0 ? '進行中' : n === 0 ? '今天' : `${n} 天後`}</span>;
  const rel = (d: Date) => { const n = daysBetween(today, d); return n === 0 ? '今天' : n > 0 ? `${n} 天後` : `${-n} 天前`; };
  const tipOf = (d: Date) => {
    const c: Partial<Record<EvType, number>> = {};
    for (const e of by[ymd(d)] || []) c[e.type] = (c[e.type] || 0) + 1;
    const parts = (Object.entries(c) as [EvType, number][]).map(([t, n]) => `${TYN[t]} ${n} 項`);
    return `${md(d)}（${WK[d.getDay()]}）${parts.length ? parts.join('、') : '無排定事項'}`;
  };
  // The answer sheet: one bubble per day, weeks as columns and weekdays as rows, like the bubbles of an exam answer card.
  const lead = SEASON_START.getDay(), weeks = Math.ceil((lead + days.length) / 7);
  const sheetRef = useRef<HTMLDivElement>(null);
  const go = (n: number) => { const i = Math.max(0, Math.min(days.length - 1, n)); setPicked(i); requestAnimationFrame(() => sheetRef.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.focus()); };
  const onKey = (e: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
    if (e.key in step) go(idx + step[e.key]);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(days.length - 1);
    else return;
    e.preventDefault();
  };
  const busy = (i: number) => (by[ymd(days[i])] || []).length > 0;
  const hop = (dir: 1 | -1) => { for (let i = idx + dir; i >= 0 && i < days.length; i += dir) if (busy(i)) return setPicked(i); };
  const level = (n: number) => n >= 6 ? ' l3' : n >= 3 ? ' l2' : n >= 1 ? ' l1' : '';
  const months = Array.from({ length: weeks }, (_, w) => {
    for (let r = 0; r < 7; r++) { const i = w * 7 + r - lead; if (i >= 0 && i < days.length && days[i].getDate() === 1) return `${days[i].getMonth() + 1} 月`; }
    return '';
  });

  return (<>
    <section class="hero"><div class="wrap">
      <div class="h-top">
        <div class="h-pitch">
          <h1><span class="nb">116 學年度</span><span class="nb">心理、諮商、臨床</span><span class="nb">碩士班考季</span></h1>
          {ph.phase === 'reg' ? <p><span class="n">{data.P.length}</span> 個系所組的報名、筆試、放榜日期與考科配分，整理自 <span class="n">{data.schools.length}</span> 校官方簡章並逐筆核對。免費、免註冊。</p>
            : ph.phase === 'exam' ? <p>報名大多已截止，接下來是列印准考證、查看試場與筆試。還有 <span class="n">{ph.examsAhead}</span> 組的筆試沒考完{ph.firstExam && <>，最近一場在 <span class="n">{md(ph.firstExam)}</span></>}。把要考的系所加入清單，就能看到自己的考程與撞期。</p>
            : ph.examsAhead ? <p>筆試大多已結束，還有 <span class="n">{ph.examsAhead}</span> 組沒考{ph.firstExam && <>，最近一場在 <span class="n">{md(ph.firstExam)}</span></>}。接下來是初試放榜、口試、正式放榜與報到。加入清單的系所會依日期列出每一步。</p>
            : <p>筆試已經結束，接下來是初試放榜、口試、正式放榜與報到。加入清單的系所會依日期列出每一步。</p>}
          <div class="h-cta">{ph.phase === 'reg' || !mine.length ? <a class="btn pri" href={ph.phase === 'reg' ? '/list?sort=reg' : '/list'}>找系所</a> : <a class="btn pri" href="/plan#progress">看我的清單</a>}
            {!mine.length ? <a class="btn" href={`/plan?l=${sampleKeys.join('-')}&sample=1`}>看範例</a> : ph.phase === 'reg' && <a class="btn" href="/plan#progress">看我的清單</a>}</div>
        </div>
        <div class="h-next">{nx ? <>
          <p class="h-lab">{myUp.some(act) ? '我的清單中，' : ''}{nx.kind === 'deadline' ? '最近的截止' : '下一件事'}</p>
          <div class="count"><span class="n">{daysBetween(today, nx.day)}</span><span>{daysBetween(today, nx.day) === 0 ? '今天' : '天後'}</span></div>
          <p class="what">{nx.s} {nx.label}<small><span class="n">{md(nx.day)}</span>（{WK[nx.day.getDay()]}）{nx.time && <span class="n"> {nx.time}</span>}{nx.note ? `，${nx.note}` : ''}</small></p>
        </> : <p class="what">目前沒有即將截止的項目</p>}
          <div class="stats">
            <a class="stat" href="/list"><b class="n">{data.P.length}</b><span>系所組</span></a>
            <a class="stat" href="/about#schools"><b class="n">{data.schools.length}</b><span>所學校</span></a>
            {mine.length ? <a class={`stat${cl.length ? ' alert' : ''}`} href="/plan"><b class="n">{cl.length}</b><span>筆試撞期</span></a>
              : ph.phase === 'reg' ? <a class="stat" href="/list?sort=reg&o=%E5%B0%9A%E5%8F%AF%E5%A0%B1%E5%90%8D"><b class="n">{ph.openNow}</b><span>組現在可報名{ph.soon > 0 && <small class="stat-sub">另 {ph.soon} 組尚未開放</small>}</span></a>
              : ph.phase === 'exam' ? <a class="stat" href="/list"><b class="n">{ph.examsAhead}</b><span>組筆試未考</span></a>
              : <a class="stat" href="/list"><b class="n">{ph.released}</b><span>組已放榜</span></a>}
          </div>
        </div>
      </div>
      <div class="sheet">
        <h2>考季劃記卡</h2>
        <div class="halves" ref={sheetRef} role="group" aria-label="考季日期，可用方向鍵移動" onKeyDown={onKey}>
          {[[0, Math.ceil(weeks / 2)], [Math.ceil(weeks / 2), weeks]].map(([w0, w1]) => <div class="bubbles" style={{ '--w': w1 - w0 }}>
            <span />{months.slice(w0, w1).map((m, j) => <span class={`bm${m || j === 0 ? ' on' : ''}`}>{m || (j === 0 ? `${days[Math.max(0, w0 * 7 - lead)].getMonth() + 1} 月` : '')}</span>)}
            {Array.from({ length: 7 }, (_, r) => <>
              <span class="bw">{WK[r]}</span>
              {Array.from({ length: w1 - w0 }, (_, j) => {
                const i = (w0 + j) * 7 + r - lead;
                if (i < 0 || i >= days.length) return <span />;
                const d = days[i], ev = by[ymd(d)] || [];
                return <button type="button" data-i={i} tabIndex={i === idx ? 0 : -1} aria-pressed={i === idx} aria-current={ymd(d) === ymd(today) ? 'date' : undefined} aria-label={tipOf(d)} title={tipOf(d)}
                  class={`b${level(ev.length)}${ev.some(e => e.type === 'rg') ? ' rg' : ''}${ymd(d) === ymd(today) ? ' td' : ''}${i === idx ? ' on' : ''}`} onClick={() => setPicked(i)} />;
              })}
            </>)}
          </div>)}
        </div>
        <div class="bkey" aria-hidden="true"><span><i />無排定</span><span><i class="l1" />1–2 項</span><span><i class="l2" />3–5 項</span><span><i class="l3" />6 項以上</span><span><i class="rg" />報名截止</span></div>
        <div class="h-day" aria-live="polite">
          <div class="h-date"><span class="n">{md(pickedDate)}</span><small>週{WK[pickedDate.getDay()]}，{rel(pickedDate)}</small></div>
          <p>{Object.values(grp).length ? Object.values(grp).map(g => `${g.s} ${g.label}${g.n > 1 ? ` ×${g.n}` : ''}`).join('、') : '當天沒有排定事項。'}</p>
          <div class="h-hop"><button type="button" class="btn" onClick={() => hop(-1)} aria-label="上一個有事項的日子">‹</button><button type="button" class="btn" onClick={() => hop(1)} aria-label="下一個有事項的日子">›</button></div>
        </div>
      </div>
    </div></section>

    <main class="wrap" id="main"><div class="bento">
      <div class="col">
      <section class="tile"><div class="sec-h"><h2>接下來</h2>
        {mine.length > 0 && <div class="seg" role="group" aria-label="範圍"><button class="chip" aria-pressed={onMine} onClick={() => setScope('mine')}>我的清單</button><button class="chip" aria-pressed={!onMine} onClick={() => setScope('all')}>全部</button></div>}</div>
        {openTickets.length > 0 && <div class="hang now-row">
          <span class="d">進行中</span>
          <span class="t">{[...new Set(openTickets.map(d => d.label))].join('、')}
            <small>{openTickets.map((d, i) => <>{i > 0 && '、'}<a href={`/s/${d.c}`} class="hl">{d.s}</a></>)}</small></span>
          <span class="badge b-mut"><span class="n">{openTickets.length}</span> 校</span>
        </div>}
        {dl.map(g => <div class="hang">
          <span class="d n">{md(g.e)}<small>週{WK[g.e.getDay()]}</small></span>
          <span class="t"><a href={`/s/${g.c}`} class="hl">{g.s}</a>
            {g.items.map(d => <small>{d.label}{d.time && <> <span class="n">{d.time}</span></>}{(d.kind === 'exam' || d.kind === 'result') && d.note && <span class="meta">，{d.note}</span>}</small>)}</span>
          {g.items.some(d => d.kind === 'deadline' || d.kind === 'after') ? badge(daysBetween(today, g.e)) : soon(daysBetween(today, g.e))}
        </div>)}
        {!dl.length && <p class="meta">目前沒有排定的日期。</p>}
        {onMine ? <p class="more-row"><a href="/plan#progress">看我的清單 →</a></p>
          : allUp.some(u => u.kind === 'deadline' && u.label === EVN.registration) && <p class="more-row"><a href="/list?sort=reg&o=%E5%B0%9A%E5%8F%AF%E5%A0%B1%E5%90%8D">依報名截止查看所有尚可報名的系所 →</a></p>}
      </section>
        <section class="tile"><h2>依領域瀏覽</h2><div class="fields">
          {FIELDS.map(f => <a class="fbtn" data-f={f} href={`/list?f=${encodeURIComponent(f)}`} style="text-decoration:none"><b class="n">{data.P.filter(p => p.f === f).length}</b><span>{f}</span></a>)}
        </div></section>
      </div>
      <div class="col">
        <section class="tile"><h2>我的清單</h2>
          {mine.length ? <>
            <div class="me-big"><div><b class="n">{mine.length}</b><span>系所組</span></div><div class={cl.length ? 'x' : ''}><b class="n">{cl.length}</b><span>筆試撞期</span></div><div><b class="n">{nDone}<small>／{tasks.length}</small></b><span>備考進度</span></div></div>
            <div class="pbar" role="img" aria-label={`備考進度 ${nDone}／${tasks.length}`}><i style={{ width: `${tasks.length ? nDone / tasks.length * 100 : 0}%` }} /></div>
            {nextTask && <p class="nexttask">下一步：<b class="n">{md(nextTask.d[1])}</b> 前，{nextTask.who}{nextTask.title}{dueTime(nextTask) && `（${dueTime(nextTask)} 截止）`}</p>}
            {nextExam && <div class="next">下一場筆試 <b class="n" style="font-size:20px">{md(nextExam.s![0])}</b>{wk(nextExam.s![0])}，{daysBetween(today, nextExam.s![0])} 天後<br />
              <a href={`/p/${nextExam.p.k}`} style="color:inherit">{nextExam.p.s} {nextExam.p.p}</a>
              <Route stations={stationsOf(nextExam.p, data)} today={today} compact /></div>}
            <div class="tools"><a class="btn pri" href="/plan#progress">看我的清單</a></div>
          </> : <>
            <p class="meta" style="margin-top:0">還沒有加入系所。</p>
            <div class="tools"><a class="btn pri" href="/list">找系所</a></div>
          </>}
        </section>
        <section class="tile"><h2>加入清單後，會幫你檢查</h2>
          <ul class="checks">{ph.phase === 'reg' ? <>
            <li><b>筆試與口試撞期</b><span class="meta">同一時段、同日兩地，連換城市應考的交通也會提醒</span></li>
            <li><b>推薦信截止</b><span class="meta">{nLetters} 組要推薦信，列出封數、誰送出與截止日；簡章有載截止日的，行事曆提前 3 週提醒</span></li>
            <li><b>放榜與報到</b><span class="meta">哪間要先報到、那時哪間還沒放榜，附各校遞補與放棄規定</span></li>
            <li><b>報考花費</b><span class="meta">報名費合計，依出發地算要跑幾趟、住幾晚</span></li>
          </> : ph.phase === 'exam' ? <>
            <li><b>筆試撞期與交通</b><span class="meta">同一時段、同日兩地，連換城市應考的交通也會提醒</span></li>
            <li><b>應試卡</b><span class="meta">記下各校試場與准考證號，印成一張帶去考場</span></li>
            <li><b>口試撞期</b><span class="meta">同一天兩地口試，或系所排日可能撞到的日子</span></li>
            <li><b>放榜與報到</b><span class="meta">哪間要先報到、那時哪間還沒放榜，附各校遞補與放棄規定</span></li>
          </> : <>
            <li><b>標記放榜結果</b><span class="meta">放榜後標記正取、備取或未錄取，備考進度跟著換成下一步</span></li>
            <li><b>放榜與報到</b><span class="meta">哪間要先報到、那時哪間還沒放榜，附各校遞補與放棄規定</span></li>
            <li><b>成績複查</b><span class="meta">各校複查的期限、方式與費用</span></li>
            <li><b>備取遞補</b><span class="meta">備取後要查詢、登記或回覆的步驟與期限</span></li>
          </>}</ul></section>
        <a class="tile tlink" href="/subjects"><h2>準備同一套科目，能報哪幾組？</h2><p class="meta" style="margin:0">選你準備的筆試科目，看哪些組的考科都在範圍內。</p><span class="more">依考科找系所 →</span></a>
        <a class="tile tlink" href="/guide"><h2>非心理系也能報考嗎？</h2><p class="meta" style="margin:0">沒有一組限定相關科系。哪些要補修，同等學力與在職生規定。</p><span class="more">跨考生與在職者 →</span></a>
        <section class="tile"><h2>尚未公告 116 學年度簡章</h2><div class="unp">{data.unpub.map(u => <span>{u[0]}<small>{unpubNote(u, now)}</small></span>)}</div></section>
      </div>
    </div></main>
  </>);
}
