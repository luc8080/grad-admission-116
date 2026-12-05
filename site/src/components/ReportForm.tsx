// Correction form: no account needed. Posts to /api/report, which opens a GitHub issue.
import { useEffect, useRef, useState } from 'preact/hooks';
import { WRONG_MAX, WRONG_MIN, validateReport } from '../lib/report';

declare global { interface Window { turnstile?: { render: (el: HTMLElement, o: object) => string; reset: (id?: string) => void } } }

type Opt = { k: string; label: string };
type State = { kind: 'idle' | 'sending' } | { kind: 'error'; field?: string; text: string } | { kind: 'done'; number: number; url: string } | { kind: 'off' };

export default function ReportForm({ options, siteKey, ghUrl }: { options: Opt[]; siteKey: string; ghUrl: string }) {
  const [program, setProgram] = useState('');
  const [wrong, setWrong] = useState('');
  const [source, setSource] = useState('');
  const [website, setWebsite] = useState('');
  const [token, setToken] = useState('');
  const [st, setSt] = useState<State>({ kind: 'idle' });
  const box = useRef<HTMLDivElement>(null);
  const wid = useRef<string | undefined>(undefined);

  // Cloudflare Turnstile is a third party: load it only once the visitor starts filling in the form.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const k = new URLSearchParams(location.search).get('k');
    const hit = options.find(o => o.k === k);
    if (hit) setProgram(hit.label);
  }, []);
  useEffect(() => {
    if (!armed) return;
    const render = () => { if (window.turnstile && box.current && !wid.current) wid.current = window.turnstile.render(box.current, { sitekey: siteKey, language: 'zh-tw', callback: (t: string) => setToken(t), 'expired-callback': () => setToken('') }); };
    if (window.turnstile) render();
    else {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true; s.onload = render;
      document.head.appendChild(s);
    }
  }, [armed]);

  const submit = async (e: Event) => {
    e.preventDefault();
    const v = validateReport({ program, wrong, source, website });
    if (!v.ok) { setSt({ kind: 'error', field: v.field, text: v.error }); return; }
    if (!token) { setSt({ kind: 'error', text: '請先完成下方的人機驗證' }); return; }
    setSt({ kind: 'sending' });
    try {
      const r = await fetch('/api/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ program, wrong, source, website, token }) });
      const j: { ok?: boolean; error?: string; message?: string; number?: number; url?: string } = await r.json().catch(() => ({})) as typeof j;
      if (r.status === 503) { setSt({ kind: 'off' }); return; }
      if (!r.ok || !j.ok) { setSt({ kind: 'error', field: j.error, text: j.message || '暫時無法送出，請稍後再試' }); window.turnstile?.reset(wid.current); setToken(''); return; }
      setSt({ kind: 'done', number: j.number ?? 0, url: j.url ?? '' });
    } catch { setSt({ kind: 'error', text: '網路連線失敗，請稍後再試' }); }
  };

  if (st.kind === 'done') return <div class="tile report-done" role="status">
    <h2>已收到，謝謝你</h2>
    <p>回報編號 <b class="n">#{st.number}</b>。核對官方來源後會更新資料，並記錄在<a href="/about#log">更正紀錄</a>。</p>
    <p class="meta">處理進度可在 <a href={st.url} target="_blank" rel="noopener">GitHub 上的 #{st.number}</a> 查看（不需登入）。</p>
    <div class="tools"><a class="btn" href="/report">再回報一筆</a></div>
  </div>;

  const err = (f: string) => st.kind === 'error' && st.field === f ? st.text : '';
  return <form class="rform" onSubmit={submit} onFocusIn={() => setArmed(true)} noValidate>
    <label>學校與系所組
      <input list="rf-programs" value={program} onInput={e => setProgram((e.target as HTMLInputElement).value)} aria-invalid={!!err('program')} aria-describedby="rf-e-program" placeholder="輸入校名或系所，例如：台大 心理" required />
      <datalist id="rf-programs">{options.map(o => <option value={o.label} />)}</datalist>
      <span class="ferr" id="rf-e-program">{err('program')}</span>
    </label>
    <label>哪裡有誤
      <textarea rows={6} value={wrong} maxLength={WRONG_MAX} onInput={e => setWrong((e.target as HTMLTextAreaElement).value)} aria-invalid={!!err('wrong')} aria-describedby="rf-h-wrong rf-e-wrong" required />
      <span class="meta" id="rf-h-wrong">網站目前寫的內容，以及正確的內容。至少 {WRONG_MIN} 字。</span>
      <span class="ferr" id="rf-e-wrong">{err('wrong')}</span>
    </label>
    <label>官方來源網址
      <input type="url" inputMode="url" value={source} onInput={e => setSource((e.target as HTMLInputElement).value)} aria-invalid={!!err('source')} aria-describedby="rf-h-source rf-e-source" placeholder="https://….edu.tw/…" required />
      <span class="meta" id="rf-h-source">簡章或學校公告的網址（.edu.tw 或 .gov.tw）。若是簡章 PDF，請在上方註明頁碼。</span>
      <span class="ferr" id="rf-e-source">{err('source')}</span>
    </label>
    <label class="hp" aria-hidden="true">網站<input tabIndex={-1} autoComplete="off" value={website} onInput={e => setWebsite((e.target as HTMLInputElement).value)} /></label>
    {!armed && <p class="meta">開始填寫後會載入 Cloudflare 人機驗證。</p>}
    <div ref={box} class="ts" />
    <p class="meta">請勿填寫姓名、電話、Email 等個人資料。送出的內容會公開在 GitHub。</p>
    {st.kind === 'error' && !st.field && <p class="ferr" role="alert">{st.text}</p>}
    {st.kind === 'error' && st.field && <p class="ferr" role="alert">請修正上方標示的欄位。</p>}
    {st.kind === 'off' && <p class="ferr" role="alert">回報功能暫時無法使用。你也可以直接<a href={ghUrl}>在 GitHub 開 Issue</a>（需要帳號）。</p>}
    <div class="tools"><button class="btn pri" type="submit" disabled={st.kind === 'sending'}>{st.kind === 'sending' ? '送出中…' : '送出回報'}</button></div>
  </form>;
}
