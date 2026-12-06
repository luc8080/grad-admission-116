import { useEffect, useState } from 'preact/hooks';
import { type ToastMsg, onToast } from '../lib/toast';

/** The site's one toast (specs/undo-toast.md): 6 seconds, held while hovered or focused; the live region is always on the page. */
export default function Toast() {
  const [m, setM] = useState<ToastMsg | null>(null);
  const [seq, setSeq] = useState(0);
  const [hold, setHold] = useState(false);
  useEffect(() => onToast(x => { setM(x); setSeq(n => n + 1); }), []);
  useEffect(() => { if (!m || hold) return; const t = setTimeout(() => setM(null), 6000); return () => clearTimeout(t); }, [m, seq, hold]);
  return <div class={`toast${m ? ' show' : ''}`} role="status" aria-live="polite"
    onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocusIn={() => setHold(true)} onFocusOut={() => setHold(false)}>
    {m && <><span class="toast-t">{m.text}</span>
      {m.undo && <button type="button" class="tb" onClick={() => { m.undo!(); setM(null); setHold(false); }}>復原</button>}
      {m.link && <a class="tb" href={m.link.href}>{m.link.label}</a>}
      <button type="button" class="tb x" aria-label="關閉提示" onClick={() => { setM(null); setHold(false); }}>×</button></>}
  </div>;
}
