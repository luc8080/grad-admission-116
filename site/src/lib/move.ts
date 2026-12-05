// Moving a list to another device: the list, its ticked steps, chosen 考區 and marked results packed into the URL fragment.
// The fragment never reaches the server, so nothing about the visitor is sent or stored anywhere.

import { type Status, isStatus } from './store';

/** s is absent in links made before results could be marked: then the marks here are left alone. */
export interface Move { l: string[]; d: string[]; z: Record<string, string>; s?: Record<string, Status> }
const KEY = /^[a-z]+[0-9a-f]{5}$/;
const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

/** Pack only what belongs to these programs: ticks of their own steps, 考區 of their own keys. */
export function encodeMove(keys: string[], done: Iterable<string>, sites: Record<string, string>, taskIds: string[], status: Record<string, Status> = {}): string {
  const ids = new Set(taskIds);
  const m: Partial<Move> = { l: keys, d: [...done].filter(id => ids.has(id)), z: Object.fromEntries(keys.filter(k => sites[k]).map(k => [k, sites[k]])) };
  m.s = Object.fromEntries(keys.filter(k => status[k]).map(k => [k, status[k]]));
  return 'move=' + b64(JSON.stringify(m));
}

/** Unpack a `#move=…` fragment, keeping only well-formed values for programs that exist. Null when absent or broken. */
export function decodeMove(hash: string, valid: Set<string>): Move | null {
  const m = /^#?move=([A-Za-z0-9_-]+)$/.exec(hash);
  if (!m) return null;
  try {
    const v = JSON.parse(unb64(m[1]));
    const l: string[] = (Array.isArray(v.l) ? v.l : []).filter((k: unknown): k is string => typeof k === 'string' && KEY.test(k) && valid.has(k));
    if (!l.length) return null;
    const d: string[] = (Array.isArray(v.d) ? v.d : []).filter((x: unknown): x is string => typeof x === 'string' && x.length < 80);
    const z = Object.fromEntries(Object.entries(v.z && typeof v.z === 'object' ? v.z : {})
      .filter((e): e is [string, string] => l.includes(e[0]) && typeof e[1] === 'string' && e[1].length < 10));
    // Marks are applied only from a well-formed map: anything else leaves this device's marks alone rather than clearing them.
    const ent = v.s && typeof v.s === 'object' && !Array.isArray(v.s) ? Object.entries(v.s) : null;
    const st = ent && ent.every(([, x]) => isStatus(x)) ? Object.fromEntries(ent.filter(([k]) => l.includes(k)) as [string, Status][]) : undefined;
    return { l: [...new Set(l)], d, z, ...(st && { s: st }) };
  } catch { return null; }
}
