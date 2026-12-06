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
/** Add or remove one group. Says which it was, the new count, whether it was saved, and the list before, for undo. */
export function toggleKey(sampleKeys: string[], k: string): { added: boolean; n: number; ok: boolean; prev: string[] } {
  const prev = readSelection(sampleKeys).keys, added = !prev.includes(k);
  const next = added ? [...prev, k] : prev.filter(x => x !== k);
  return { added, n: next.length, ok: writeSelection(next), prev };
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
/** Save one 考區 (empty clears it); false when the browser refuses storage. */
export function writeSite(k: string, city: string): boolean {
  const s = readSites();
  if (city) s[k] = city; else delete s[k];
  let ok = true;
  try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch { ok = false; }
  window.dispatchEvent(new CustomEvent(SEVT));
  return ok;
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
  window.dispatchEvent(new CustomEvent(EVT)); window.dispatchEvent(new CustomEvent(SEVT)); window.dispatchEvent(new CustomEvent('ga116:done')); window.dispatchEvent(new CustomEvent('ga116:status'));
}

// Small per-program maps kept in this browser only: results status (ga116.status) and exam-card notes (ga116.card).
function readMap<T>(key: string, ok: (v: unknown) => v is T): Record<string, T> {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([k, x]) => /^[a-z]+[0-9a-f]{5}$/.test(k) && ok(x))) as Record<string, T> : {};
  } catch { return {}; }
}
function writeMap<T>(key: string, evt: string, m: Record<string, T>): boolean {
  let ok = true;
  try { localStorage.setItem(key, JSON.stringify(m)); } catch { ok = false; }
  window.dispatchEvent(new CustomEvent(evt));
  return ok;
}
function onMap(evt: string, fn: () => void) {
  window.addEventListener(evt, fn); window.addEventListener('storage', fn);
  return () => { window.removeEventListener(evt, fn); window.removeEventListener('storage', fn); };
}

/** What happened to each group after results, as the visitor marks it. */
export const STATUSES = ['pass1', 'out1', 'admit', 'wait', 'out', 'enrolled', 'declined'] as const;
export type Status = typeof STATUSES[number];
export const STATUS_LABEL: Record<Status, string> = { pass1: '初試通過', out1: '初試未通過', admit: '正取', wait: '備取', out: '未錄取', enrolled: '已報到', declined: '已放棄' };
const isStatus = (v: unknown): v is Status => typeof v === 'string' && (STATUSES as readonly string[]).includes(v);
export const readStatus = () => readMap('ga116.status', isStatus);
export function writeStatus(k: string, s: Status | '') { const m = readStatus(); if (s) m[k] = s; else delete m[k]; return writeMap('ga116.status', 'ga116:status', m); }
/** Results brought from another device: for the groups in that list, the link's marks replace these (a cleared mark clears). */
export function mergeStatus(z: Record<string, Status>, keys: string[] = Object.keys(z)) {
  const m = readStatus(); for (const k of keys) delete m[k];
  return writeMap('ga116.status', 'ga116:status', { ...m, ...z });
}
export const onStatus = (fn: () => void) => onMap('ga116:status', fn);
export { isStatus };

/** The visitor's own exam-day notes per group: 試場 and 准考證號, typed in from the admission ticket. Never leaves the browser. */
export interface Card { room?: string; no?: string }
const isCard = (v: unknown): v is Card => !!v && typeof v === 'object' && Object.values(v as object).every(x => typeof x === 'string' && x.length <= 60);
export const readCards = () => readMap('ga116.card', isCard);
export function writeCard(k: string, c: Card) { const m = readCards(); const v = { room: c.room?.trim() || undefined, no: c.no?.trim() || undefined };
  if (v.room || v.no) m[k] = JSON.parse(JSON.stringify(v)); else delete m[k]; return writeMap('ga116.card', 'ga116:card', m); }
export const onCards = (fn: () => void) => onMap('ga116:card', fn);

/**
 * The list a calendar subscription was made for (sorted keys joined by "-"), so /plan can say when the list has changed since
 * (specs/plan-phase.md PLAN-16). The subscription URL itself is built from the list and never updates on its own.
 */
const SUBKEY = 'ga116.subscribed';
export const listId = (keys: string[]) => [...keys].sort().join('-');
export function readSubscribed(): string | null { try { return localStorage.getItem(SUBKEY); } catch { return null; } }
export function writeSubscribed(keys: string[]) { try { localStorage.setItem(SUBKEY, listId(keys)); } catch { /* private mode */ } }
/** Another tab subscribed (or its marker changed): the storage event only fires in the other tabs (PLAN-20). */
export function onSubscribed(fn: (v: string | null) => void) {
  const h = (e: StorageEvent) => { if (e.key === SUBKEY || e.key === null) fn(readSubscribed()); };
  window.addEventListener('storage', h);
  return () => window.removeEventListener('storage', h);
}
