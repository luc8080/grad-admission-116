// Side-by-side comparison of 2–4 programs. Starts from #l=key-key… (older links: ?l=) or the visitor's list; the fragment keeps
// the choice so it can be shared without the list ever reaching the server.
import { useEffect, useState } from 'preact/hooks';
import { useSelection } from '../lib/hooks';
import { FieldTag, ProgramName } from './Visual';
import AddButton from './AddButton';
import type { CompareRow } from '../lib/compare';
import type { Field } from '../lib/model';

const MAX = 4;
const ROWS: [keyof CompareRow, string][] = [
  ['q', '一般生名額'], ['reg', '網路報名截止'], ['we', '筆試'], ['wr', '初試放榜'], ['iv', '口試'], ['fr', '放榜'],
  ['subjects', '筆試科目'], ['weights', '成績比重'], ['bg', '非本科系背景'], ['apps', '最近報名人數'], ['papers', '考古題'],
];

export default function Compare({ rows, sampleKeys }: { rows: CompareRow[]; sampleKeys: string[] }) {
  const by = Object.fromEntries(rows.map(r => [r.k, r]));
  const sel = useSelection(sampleKeys, new Set(rows.map(r => r.k)));
  const [keys, setKeys] = useState<string[] | null>(null);
  const [fromUrl, setFromUrl] = useState(0);
  useEffect(() => {
    const read = () => {
      const l = location.hash.startsWith('#l=') ? location.hash.slice(3) : new URLSearchParams(location.search).get('l');
      if (l) { const v = [...new Set(l.split('-').filter(k => by[k]))]; setFromUrl(v.length); setKeys(v.slice(0, MAX)); }
    };
    read(); addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);
  // Without a list in the link the page follows the visitor's list until they change the selection here.
  const cur = (keys ?? sel.keys.filter(k => by[k]).slice(0, MAX));
  const set = (n: string[]) => { setKeys(n); setFromUrl(0); history.replaceState(null, '', n.length ? `${location.pathname}#l=${n.join('-')}` : location.pathname); };
  const cols = cur.map(k => by[k]);
  const schools = [...new Set(rows.map(r => r.s))];
  // The list (or a link) can hold more than fit side by side: say so instead of dropping the rest silently.
  const total = keys ? fromUrl : sel.keys.filter(k => by[k]).length;

  return <div class="cmp">
    <div class="tools cmp-pick">
      {cur.length < MAX && <select aria-label="加入比較" value="" onChange={e => { const v = (e.target as HTMLSelectElement).value; if (v && !cur.includes(v)) set([...cur, v]); }}>
        <option value="">＋ 加入要比較的系所組（{cur.length}／{MAX}）</option>
        {schools.map(s => <optgroup label={s}>{rows.filter(r => r.s === s && !cur.includes(r.k)).map(r => <option value={r.k}>{r.s} {r.p}</option>)}</optgroup>)}
      </select>}
      {sel.keys.length > 0 && keys && <button class="btn" onClick={() => set(sel.keys.filter(k => by[k]).slice(0, MAX))}>改用我的清單</button>}
    </div>
    {cols.length === 0 ? <p class="lede">從上方選 2 到 4 組。</p> :
      <div class="tscroll"><table class="dtable cmp-t" style={{ '--n': cols.length } as Record<string, number>}>
        <thead><tr><th scope="col" class="cmp-h">項目</th>{cols.map(r => <th scope="col" data-f={r.f}>
          <div class="meta">{r.s} {r.city} <FieldTag f={r.f as Field} /></div>
          <a href={`/p/${r.k}`} class="cmp-name"><ProgramName name={r.p} /></a>
          <div class="cmp-acts"><AddButton k={r.k} name={`${r.s} ${r.p}`} sampleKeys={sampleKeys} variant="round" />
            <button class="linkbtn" onClick={() => set(cur.filter(k => k !== r.k))} aria-label={`從比較移除 ${r.s} ${r.p}`}>移除</button></div>
        </th>)}</tr></thead>
        <tbody>{ROWS.map(([f, label]) => <tr><th scope="row" class="cmp-h">{label}</th>{cols.map(r => <td class={f === 'q' || f === 'reg' || f === 'we' || f === 'wr' || f === 'iv' || f === 'fr' ? 'n' : ''}>
          {r[f]}{f === 'bg' && r.bgNote && <div class="meta">{r.bgNote}</div>}</td>)}</tr>)}</tbody>
      </table></div>}
    {total > MAX && cur.length === MAX && <p class="meta" role="status">一次最多並排 {MAX} 組，先列出清單前 {MAX} 組。</p>}
    {cols.length === 1 && <p class="meta">再加入至少一組才能比較。</p>}
  </div>;
}
