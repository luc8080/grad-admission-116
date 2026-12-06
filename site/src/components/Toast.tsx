import { useEffect, useRef, useState } from 'preact/hooks';
import { type ToastMsg, onToast } from '../lib/toast';

/** Where focus goes when the toast closes from inside (TOAST-09): the button that raised it, else one with the
 *  same name (a removed row put back by undo), else #main without scrolling. */
function returnFocus(from: HTMLElement | null, label: string | null) {
  const same = label ? [...document.querySelectorAll<HTMLElement>('[aria-label]')].filter(e => e.getAttribute('aria-label') === label) : [];
  // A node the page reused for another row has another name: not the same button. A toggle (aria-pressed)
  // renames itself (加入 → 移出) and is still the same control.
  const kept = from?.isConnected && (from.getAttribute('aria-label') === label || from.hasAttribute('aria-pressed'));
  const to = kept ? from : same.length === 1 ? same[0] : null;
  if (to) { to.focus({ preventScroll: true }); return; }
  const main = document.getElementById('main');
  if (!main) return;
  if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
  main.focus({ preventScroll: true });
}

/** The site's one toast (specs/undo-toast.md): 6 seconds, held while hovered or focused; the live region is always on the page.
 *  The text span is keyed per toast so the same words twice are a new node and get read again (TOAST-10). */
export default function Toast() {
  const [m, setM] = useState<ToastMsg | null>(null);
  const [seq, setSeq] = useState(0);
  const [hold, setHold] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const origin = useRef<{ el: HTMLElement | null; label: string | null }>({ el: null, label: null });
  useEffect(() => onToast(x => {
    const a = document.activeElement as HTMLElement | null;
    const btn = a && a !== document.body && !box.current?.contains(a) && a.matches('button, a, [role="button"]') ? a : null;
    if (!box.current?.contains(a)) origin.current = { el: btn, label: btn?.getAttribute('aria-label') ?? null };
    setM(x); setSeq(n => n + 1);
  }), []);
  useEffect(() => { if (!m || hold) return; const t = setTimeout(() => setM(null), 6000); return () => clearTimeout(t); }, [m, seq, hold]);
  const close = (undo?: () => void) => {
    const inside = !!box.current?.contains(document.activeElement);
    undo?.(); setM(null); setHold(false);
    // Let the page re-render (undo may put a row back) before looking for the button.
    if (inside) requestAnimationFrame(() => returnFocus(origin.current.el, origin.current.label));
  };
  return <div ref={box} class={`toast${m ? ' show' : ''}`} role="status" aria-live="polite"
    onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocusIn={() => setHold(true)} onFocusOut={() => setHold(false)}>
    {m && <><span class="toast-t" key={seq}>{m.text}</span>
      {m.undo && <button type="button" class="tb" onClick={() => close(m.undo)}>復原</button>}
      {m.link && <a class="tb" href={m.link.href}>{m.link.label}</a>}
      <button type="button" class="tb x" aria-label="關閉提示" onClick={() => close()}>×</button></>}
  </div>;
}
