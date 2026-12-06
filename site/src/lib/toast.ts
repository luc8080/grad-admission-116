// One toast at a time for the whole site (specs/undo-toast.md): components call notify(), the Toast island in Base shows it.
// A newer toast replaces the one on screen. Undo puts back only what that one action changed.
import { readSelection, toggleKey, writeSelection } from './store';

export interface ToastMsg { text: string; undo?: () => void; link?: { href: string; label: string } }
const EVT = 'ga116:toast';
export function notify(m: ToastMsg) { window.dispatchEvent(new CustomEvent<ToastMsg>(EVT, { detail: m })); }
export function onToast(fn: (m: ToastMsg) => void) {
  const h = (e: Event) => fn((e as CustomEvent<ToastMsg>).detail);
  window.addEventListener(EVT, h);
  return () => window.removeEventListener(EVT, h);
}
export const SAVE_FAIL = '這個瀏覽器無法儲存清單，可能是無痕模式或封鎖了網站資料';

/** Add or remove one group and say so, with undo; 看清單 everywhere but /plan itself. name is 「學校 系所組」. */
export function toggleWithToast(sampleKeys: string[], k: string, name: string, onPlan = location.pathname.startsWith('/plan')) {
  const r = toggleKey(sampleKeys, k);
  if (!r.ok) { notify({ text: SAVE_FAIL }); return; }
  // Undo reverses only this group, on the list as it is now (another tab may have changed it meanwhile).
  const undo = () => { const cur = readSelection(sampleKeys).keys;
    if (r.added) writeSelection(cur.filter(x => x !== k));
    else if (!cur.includes(k)) { const at = Math.min(r.prev.indexOf(k), cur.length); writeSelection([...cur.slice(0, at), k, ...cur.slice(at)]); } };
  notify(r.added
    ? { text: `已加入${name}，清單共 ${r.n} 組`, undo, link: onPlan ? undefined : { href: '/plan', label: '看清單' } }
    : { text: `已移出${name}`, undo });
}
