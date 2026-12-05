import { useMemo, useRef, useState } from 'preact/hooks';
import { useNow, useSelection, useToday } from '../lib/hooks';
import {
  type Data, EVN, deadlineEnd, registrationOf, FIELDS, SEASON_END, SEASON_START, WK, clashes, daysBetween, fd, md, seasonDays, seasonPos,
  type Upcoming, sessionsOf, span, tm, upcomingEvents, wk, ymd,
} from '../lib/model';
import { Route, stationsOf } from './Visual';
import { dueTime, nextOf, tasksOf, useDone } from '../lib/progress';

type EvType = 'rg' | 'we' | 'iv' | 'rs';
const COL: Record<EvType, string> = { rg: '#ffb4a3', we: '#ffffff', iv: '#7fd3c8', rs: 'rgba(255,255,255,.38)' };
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
  const max = Math.max(...days.map(d => (by[ymd(d)] || []).length), 1);
  const [picked, setPicked] = useState<number | null>(null);
  const defIdx = Math.max(0, days.findIndex(d => d >= today && by[ymd(d)]));
  const idx = picked ?? defIdx;
  const pickedDate = days[idx];
  const stripRef = useRef<HTMLDivElement>(null);

  const mine = data.P.filter(p => sel.keys.includes(p.k));
  const cl = clashes(mine, sess);
  const reg = registrationOf(data);
  const nOpen = data.P.filter(p => { const r = reg[p.c], e = r && deadlineEnd(r.en); return !!e && e >= now; }).length;
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const onMine = mine.length > 0 && scope === 'mine';
  const myUp = useMemo(() => mine.length ? upcomingEvents(data, now, new Set(mine.map(p => p.k))) : [], [data, now, sel.keys.join()]);
  const allUp = useMemo(() => upcomingEvents(data, now), [data, now]);
  // The countdown shows the next thing to act on (a cutoff, a ticket to print, an exam), not a result to wait for.
  const act = (u: Upcoming) => u.kind === 'deadline' || u.kind === 'ticket' || u.kind === 'exam';
  const nx = myUp.find(act) || allUp.find(act);
  // One row per school and day: a school's registration, payment and upload cutoffs on the same day read as one errand.
  const dlg: { e: Date; c: string; s: string; items: Upcoming[] }[] = [];
  for (const d of onMine ? myUp : allUp) { const g = dlg.find(g => ymd(g.e) === ymd(d.day) && g.c === d.c); if (g) g.items.push(d); else dlg.push({ e: d.day, c: d.c, s: d.s, items: [d] }); }
  const dl = dlg.slice(0, 6);
  const tasks = tasksOf(data, mine);
  const nDone = tasks.filter(t => done.has(t.id)).length;
  const nextTask = nextOf(tasks, now, t => done.has(t.id));
  const nextExam = mine.map(p => ({ p, s: span(p.we) })).filter(x => x.s && daysBetween(today, x.s[0]) >= 0).sort((a, b) => +a.s![0] - +b.s![0])[0];
  const grp: Record<string, { s: string; label: string; n: number }> = {};
  for (const e of by[ymd(pickedDate)] || []) (grp[e.type + e.s] ||= { s: e.s, label: e.label, n: 0 }).n++;
  const badge = (n: number) => n === 0 ? <span class="badge b-red">今天截止</span> : n <= 3 ? <span class="badge b-red">剩 {n} 天</span> : n <= 14 ? <span class="badge b-or">剩 {n} 天</span> : <span class="badge b-mut">{n} 天後</span>;
  const soon = (n: number) => <span class="badge b-mut">{n === 0 ? '今天' : `${n} 天後`}</span>;
  const N = seasonDays();
  const rel = (d: Date) => { const n = daysBetween(today, d); return n === 0 ? '今天' : n > 0 ? `${n} 天後` : `${-n} 天前`; };
  const tipOf = (d: Date) => {
    const c: Partial<Record<EvType, number>> = {};
    for (const e of by[ymd(d)] || []) c[e.type] = (c[e.type] || 0) + 1;
    const parts = (Object.entries(c) as [EvType, number][]).map(([t, n]) => `${TYN[t]} ${n} 項`);
    return `${fd(d)}：${parts.length ? parts.join('、') : '無排定事項'}`;
  };
  // The strip is one slider: drag or tap to scrub, arrow keys to step.
  const fromX = (x: number) => { const r = stripRef.current!.getBoundingClientRect(); setPicked(Math.max(0, Math.min(days.length - 1, Math.floor((x - r.left) / r.width * days.length)))); };
  const onKey = (e: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageDown: -7, PageUp: 7 };
    if (e.key in step) setPicked(Math.max(0, Math.min(days.length - 1, idx + step[e.key])));
    else if (e.key === 'Home') setPicked(0);
    else if (e.key === 'End') setPicked(days.length - 1);
    else return;
    e.preventDefault();
  };

  return (<>
    <section class="hero"><div class="wrap">
      <div class="hgrid">
        <div class="h-pitch">
          <h1>116 學年度心理、諮商、臨床碩士班考季</h1>
          <p>{data.P.length} 個系所組的報名、筆試、放榜日期與考科配分，整理自 {data.schools.length} 校官方簡章並逐筆核對。免費、免註冊，加入清單就能檢查筆試撞期。</p>
          <ul class="trust"><li>來源：各校官方簡章</li><li>核對日期 <span class="n">{data.verified}</span></li><li>清單只存在你的瀏覽器</li></ul>
          <div class="h-cta"><a class="hbtn" href="/list?sort=reg">找系所</a>{!mine.length && <a class="hbtn on" href={`/plan?l=${sampleKeys.join('-')}&sample=1`}>看撞期檢查範例</a>}</div>
        </div>
        <div class="h-count">{nx ? <>
          <p class="eyebrow">{myUp.some(act) ? '我的清單' : '全部系所'}・{nx.kind === 'deadline' ? '最近截止' : '下一件事'}</p>
          <div class="count"><span class="n">{daysBetween(today, nx.day)}</span><span>天</span></div>
          <p class="what">{nx.s} {nx.label}<small><span class="n" style="font-size:18px">{md(nx.day)}</span>{wk(nx.day)}{nx.time}{nx.note ? `・${nx.note}` : ''}</small></p>
        </> : <p class="what">目前沒有即將截止的項目</p>}</div>
        <div class="stats">
          <a class="stat" href="/list"><b class="n">{data.P.length}</b><span>系所組</span></a>
          <a class="stat" href="/about#schools"><b class="n">{data.schools.length}</b><span>所學校</span></a>
          {mine.length ? <a class={`stat${cl.length ? ' alert' : ''}`} href="/plan"><b class="n">{cl.length}</b><span>清單撞期</span></a>
            : <a class="stat" href="/list?sort=reg&o=%E5%B0%9A%E5%8F%AF%E5%A0%B1%E5%90%8D"><b class="n">{nOpen}</b><span>組尚可報名</span></a>}
        </div>
        <div class="dayinfo" aria-live="polite">
          <div><span class="n">{md(pickedDate)}</span>{wk(pickedDate)}<div class="rel">{rel(pickedDate)}</div></div>
          <ul>{Object.values(grp).length ? Object.values(grp).map(g => <li>{g.s} {g.label}{g.n > 1 ? ` ×${g.n}` : ''}</li>) : <li>當日無排定事項</li>}</ul>
        </div>
        <div class="strip-wrap">
          <div class="strip" ref={stripRef} role="slider" tabIndex={0} aria-label="考季日期" aria-valuemin={0} aria-valuemax={days.length - 1} aria-valuenow={idx} aria-valuetext={tipOf(pickedDate)}
            onKeyDown={onKey}
            onPointerDown={e => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); fromX(e.clientX); }}
            onPointerMove={e => { if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) fromX(e.clientX); }}>
            {days.map((d, i) => {
              const c: Partial<Record<EvType, number>> = {};
              for (const e of by[ymd(d)] || []) c[e.type] = (c[e.type] || 0) + 1;
              return <span class={`day${i === idx ? ' on' : ''}`} title={tipOf(d)}>
                {(['rg', 'we', 'iv', 'rs'] as EvType[]).filter(t => c[t]).map(t => <i style={{ height: `${c[t]! / max * 100}%`, background: COL[t] }} />)}
              </span>;
            })}
          </div>
          {today >= SEASON_START && today <= SEASON_END && <div class="today" style={{ left: `${seasonPos(today)}%` }}><span>今天</span></div>}
          <div class="months">{Array.from({ length: 6 }, (_, m) => {
            const s = new Date(2026, 10 + m, 1), e = new Date(2026, 11 + m, 0);
            return <span style={{ width: `${(daysBetween(s, e) + 1) / N * 100}%` }}>{s.getMonth() + 1} 月</span>;
          })}</div>
        </div>
        <div class="legend">{(Object.entries(TYN) as [EvType, string][]).map(([t, n]) => <span><b style={{ background: COL[t] }} />{n}</span>)}<span class="hint">拖曳圖表或使用方向鍵選擇日期</span></div>
      </div>
    </div></section>

    <main class="wrap" id="main"><div class="bento">
      <div class="col">
      <section class="tile"><div class="sec-h"><h2>接下來</h2>
        {mine.length > 0 && <div class="seg" role="group" aria-label="範圍"><button class="chip" aria-pressed={onMine} onClick={() => setScope('mine')}>我的清單</button><button class="chip" aria-pressed={!onMine} onClick={() => setScope('all')}>全部</button></div>}</div>
        {dl.map(g => <div class="hang">
          <span class="d n">{md(g.e)}<small>週{WK[g.e.getDay()]}</small></span>
          <span class="t"><a href={`/s/${g.c}`} class="hl">{g.s}</a>
            {g.items.map(d => <small>{d.label}{d.time && <> <span class="n">{d.time}</span></>}{(d.kind === 'exam' || d.kind === 'result') && d.note && <span class="meta">・{d.note}</span>}</small>)}</span>
          {g.items.some(d => d.kind === 'deadline' || d.kind === 'after') ? badge(daysBetween(today, g.e)) : soon(daysBetween(today, g.e))}
        </div>)}
        {!dl.length && <p class="meta">目前沒有排定的日期。</p>}
        {onMine ? <p class="more-row"><a href="/plan#progress">查看完整備考進度 →</a></p>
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
            {nextExam && <div class="next">下一場筆試 <b class="n" style="font-size:20px">{md(nextExam.s![0])}</b>{wk(nextExam.s![0])}・{daysBetween(today, nextExam.s![0])} 天後<br />
              <a href={`/p/${nextExam.p.k}`} style="color:inherit">{nextExam.p.s}・{nextExam.p.p}</a>
              <Route stations={stationsOf(nextExam.p, data)} today={today} compact /></div>}
            <div class="tools"><a class="btn pri" href="/plan#progress">查看備考進度與撞期</a></div>
          </> : <>
            <p class="meta" style="margin-top:0">還沒有加入系所。挑選想報考的系所後，這裡會顯示備考進度、筆試撞期與下一個截止日。清單只儲存在這個瀏覽器。</p>
            <div class="tools"><a class="btn pri" href="/list">瀏覽系所</a><a class="btn" href={`/plan?l=${sampleKeys.join('-')}&sample=1`}>查看撞期範例</a></div>
          </>}
        </section>
        <a class="tile tlink" href="/subjects"><h2>準備同一套科目，能報哪幾組？</h2><p class="meta" style="margin:0">選擇你準備的筆試科目，看哪些系所組的考科都在範圍內，哪些只差一科。</p><span class="more">依考科找系所 →</span></a>
        <a class="tile tlink" href="/guide"><h2>非心理系也能報考嗎？</h2><p class="meta" style="margin:0">沒有任何一組限定相關科系。看哪些組不限科系也不用補修、哪些錄取後要補修，以及同等學力與在職生的規定。</p><span class="more">跨考生與在職者 →</span></a>
        <section class="tile"><h2>尚未公告 116 學年度簡章</h2><div class="unp">{data.unpub.map(([s, n]) => <span>{s}<small>{n}</small></span>)}</div></section>
      </div>
    </div></main>
  </>);
}
