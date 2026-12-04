// "My list": program keys kept in this browser only (localStorage), shared across islands via an event.
// A new visitor starts with an empty list; the sample list is only shown on request (/plan?l=…&sample=1).

const KEY = 'ga116.sel';
const EVT = 'ga116:sel';

export interface Selection { keys: string[]; sample: boolean }

export function readSelection(sampleKeys: string[], valid?: Set<string>): Selection {
  let raw: unknown = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { raw = null; }
  void sampleKeys;
  if (!Array.isArray(raw)) return { keys: [], sample: false };
  return { keys: raw.filter((k): k is string => typeof k === 'string' && (!valid || valid.has(k))), sample: false };
}
export function writeSelection(keys: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify([...new Set(keys)])); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent(EVT));
}
export function onSelection(fn: () => void) {
  const h = () => fn();
  window.addEventListener(EVT, h);
  window.addEventListener('storage', h);
  return () => { window.removeEventListener(EVT, h); window.removeEventListener('storage', h); };
}
export function toggleKey(sampleKeys: string[], k: string) {
  const cur = readSelection(sampleKeys).keys;
  writeSelection(cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]);
}
