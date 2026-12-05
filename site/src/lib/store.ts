// "My list": program keys kept in this browser only (localStorage), shared across islands via an event.
// A new visitor starts with an empty list; the sample list is only shown on request (/plan?l=…&sample=1); a list shared by someone arrives as /plan#l=… so it never reaches the server.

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
/** Save the list; false when the browser refuses storage (private mode, blocked, full). */
export function writeSelection(keys: string[]): boolean {
  let ok = true;
  try { localStorage.setItem(KEY, JSON.stringify([...new Set(keys)])); } catch { ok = false; }
  window.dispatchEvent(new CustomEvent(EVT));
  return ok;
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

// Chosen 考區 per program (only for programs whose brochure offers more than one exam site), this browser only.
const SKEY = 'ga116.site';
const SEVT = 'ga116:site';
export function readSites(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(SKEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, c]) => typeof c === 'string')) as Record<string, string> : {};
  } catch { return {}; }
}
export function writeSite(k: string, city: string) {
  const s = readSites();
  if (city) s[k] = city; else delete s[k];
  try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent(SEVT));
}
export function mergeSites(z: Record<string, string>): boolean {
  let ok = true;
  try { localStorage.setItem(SKEY, JSON.stringify({ ...readSites(), ...z })); } catch { ok = false; }
  window.dispatchEvent(new CustomEvent(SEVT));
  return ok;
}
export function onSites(fn: () => void) {
  window.addEventListener(SEVT, fn); window.addEventListener('storage', fn);
  return () => { window.removeEventListener(SEVT, fn); window.removeEventListener('storage', fn); };
}

/** The raw stored values of some keys, to put back if a multi-key write fails halfway. */
export function snapshot(keys: string[]): Record<string, string | null> {
  const o: Record<string, string | null> = {};
  for (const k of keys) { try { o[k] = localStorage.getItem(k); } catch { o[k] = null; } }
  return o;
}
export function restore(snap: Record<string, string | null>) {
  for (const [k, v] of Object.entries(snap)) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* nothing more to do */ } }
  window.dispatchEvent(new CustomEvent(EVT)); window.dispatchEvent(new CustomEvent(SEVT)); window.dispatchEvent(new CustomEvent('ga116:done'));
}
