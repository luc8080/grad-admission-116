// What a list costs: registration fees (from the brochures) and how many trips / nights the exams take from home.
// No prices are invented: the visitor types their own fare and lodging if they want a total.
import { type Program, type Region, span, ymd } from './model';
import type { Fee } from './fees';

const area = (city: string) => (city === '新北' ? '台北' : city);
export interface Trip { stage: 'exam' | 'interview'; city: string; days: string[]; far: boolean; nights: number; who: string[]; undated?: boolean; /** Interviews held on this exam trip (same day, same city). */ iv?: string[] }
export interface Cost {
  fees: { p: Program; f: Fee }[]; base: number; second: number; missing: Program[];
  trips: Trip[]; examTrips: Trip[]; ivTrips: Trip[];
}

const daysOf = (v: string) => { const s = span(v); if (!s) return []; const out: string[] = []; for (let d = new Date(s[0]); d <= s[1]; d.setDate(d.getDate() + 1)) out.push(ymd(d)); return out; };
const next = (d: string) => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + 1); return ymd(t); };

/**
 * Trips from `home`: exam days grouped by place (same day, same city = one trip; consecutive days in one city = one trip).
 * A trip to another region is "far": it counts one night before each exam day. Interviews are at the main campus and only
 * matter if invited; an interview given as a date range (the department picks the day) counts as one undated trip.
 */
export function costOf(ps: Program[], fees: Record<string, Fee>, home: string, regionOf: Record<string, Region>): Cost {
  const withFee = ps.filter(p => fees[p.k]).map(p => ({ p, f: fees[p.k] }));
  const build = (stage: Trip['stage'], items: { city: string; days: string[]; who: string; undated?: boolean }[]): Trip[] => {
    const at: Record<string, { city: string; who: Set<string>; undated?: boolean }> = {};
    for (const it of items) {
      if (!home || area(it.city) === area(home)) continue;
      for (const d of it.undated ? [it.days[0]] : it.days) {
        const k = `${d}|${area(it.city)}`;
        const o = (at[k] ||= { city: it.city, who: new Set(), undated: it.undated });
        o.who.add(it.who);
      }
    }
    const keys = Object.keys(at).sort();
    const out: Trip[] = [];
    for (const k of keys) {
      const [d, a] = k.split('|'), o = at[k];
      const last = out.find(t => area(t.city) === a && !t.undated && !o.undated && next(t.days[t.days.length - 1]) === d);
      if (last) { last.days.push(d); o.who.forEach(w => !last.who.includes(w) && last.who.push(w)); continue; }
      out.push({ stage, city: o.city, days: [d], far: false, nights: 0, who: [...o.who], undated: o.undated });
    }
    for (const t of out) { t.far = !!regionOf[t.city] && regionOf[t.city] !== regionOf[home]; t.nights = t.far ? t.days.length : 0; }
    return out;
  };
  const examTrips = build('exam', ps.filter(p => span(p.we)).map(p => ({ city: p.ws?.[0]?.city || p.city, days: daysOf(p.we), who: p.s })));
  // An interview on a day you are already in that city for a written exam (慈濟: both on 3/6 in 花蓮) is not another trip.
  const ivTrips = build('interview', ps.filter(p => span(p.iv)).map(p => { const ds = daysOf(p.iv); return { city: p.city, days: ds, who: p.s, undated: ds.length > 1 }; }))
    .filter(t => {
      const host = !t.undated && examTrips.find(e => area(e.city) === area(t.city) && t.days.every(d => e.days.includes(d)));
      if (!host) return true;
      host.iv = [...new Set([...(host.iv || []), ...t.who])];
      return false;
    });
  return {
    fees: withFee, base: withFee.reduce((n, x) => n + x.f.base, 0), second: withFee.reduce((n, x) => n + x.f.second, 0),
    missing: ps.filter(p => !fees[p.k]), trips: [...examTrips, ...ivTrips], examTrips, ivTrips,
  };
}
