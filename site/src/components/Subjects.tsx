// Pick the subjects you are preparing; see which programs that covers fully, and which need one more.
import { useEffect, useState } from 'preact/hooks';
import { FieldTag, ProgramName } from './Visual';
import AddButton from './AddButton';
import type { Field } from '../lib/model';

type Row = { k: string; s: string; p: string; f: string; topics: string[]; subjects: string[] };
const PRESETS: [string, string[]][] = [
  ['普心＋研究法', ['普通心理學', '研究法與統計']],
  ['諮商＋研究法', ['諮商與輔導', '研究法與統計']],
  ['普心＋研究法＋臨床', ['普通心理學', '研究法與統計', '臨床與變態']],
];

export default function Subjects({ rows, topics, notes, sampleKeys = [] }: { rows: Row[]; topics: string[]; notes: Record<string, string>; sampleKeys?: string[] }) {
  const [sel, setSel] = useState<string[]>([]);
  useEffect(() => { const t = new URLSearchParams(location.search).get('t'); if (t) setSel(t.split(',').filter(x => topics.includes(x))); }, []);
  const set = (n: string[]) => {
    const v = topics.filter(t => n.includes(t));
    setSel(v);
    history.replaceState(null, '', v.length ? `?t=${v.map(encodeURIComponent).join(',')}` : location.pathname);
  };
  const toggle = (t: string) => set(sel.includes(t) ? sel.filter(x => x !== t) : [...sel, t]);
  const written = rows.filter(r => r.topics.length);
  const missing = (r: Row) => r.topics.filter(t => !sel.includes(t));
  const full = written.filter(r => missing(r).length === 0);
  const one = written.filter(r => missing(r).length === 1);
  const count = (t: string) => written.filter(r => r.topics.includes(t)).length;

  const item = (r: Row, extra?: string) => <li data-f={r.f} class="sj-row">
    <AddButton k={r.k} name={`${r.s} ${r.p}`} sampleKeys={sampleKeys} variant="round" />
    <div><a href={`/p/${r.k}`}>{r.s} <ProgramName name={r.p} /></a> <FieldTag f={r.f as Field} />{extra && <span class="badge b-mut" style="margin-left:6px">還要準備：{extra}</span>}</div>
    <div class="meta">筆試：{r.subjects.join('、')}</div>
  </li>;

  return <div class="subj-pick">
    <div class="tile">
      <h2 style="margin-top:0">你準備了哪些科目？</h2>
      <div class="seg wrap-seg" role="group" aria-label="考科">{topics.map(t =>
        <button class="chip" aria-pressed={sel.includes(t)} title={notes[t]} onClick={() => toggle(t)}>{t} <span class="n meta">{count(t)}</span></button>)}</div>
      <p class="meta" style="margin:10px 0 0">常見組合：{PRESETS.map(([l, v], i) => <>{i > 0 && '、'}<button class="linkbtn" onClick={() => set(v)}>{l}</button></>)}{sel.length > 0 && <>　<button class="linkbtn" onClick={() => set([])}>清除</button></>}</p>
    </div>
    {sel.length === 0 ? <p class="lede" style="margin-top:20px">科目旁的數字是有考這類科目的組數。</p> : <div role="status">
      <section class="sec"><h2>考科都在範圍內<span class="meta" style="font-size:16px;font-weight:400;margin-left:12px">{full.length} 組</span></h2>
        {full.length ? <ul class="plist glist">{full.map(r => item(r))}</ul> : <p class="meta">沒有系所組的筆試只考這些科目。</p>}</section>
      <section class="sec"><h2>只差一類科目<span class="meta" style="font-size:16px;font-weight:400;margin-left:12px">{one.length} 組</span></h2>
        {one.length ? <ul class="plist glist">{one.map(r => item(r, missing(r)[0]))}</ul> : <p class="meta">沒有只差一類科目的系所組。</p>}</section>
    </div>}
  </div>;
}
