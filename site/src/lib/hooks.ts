import { useEffect, useMemo, useState } from 'preact/hooks';
import { type Card, type Status, onCards, onSelection, onSites, onStatus, readCards, readSelection, readSites, readStatus, type Selection } from './store';
import { startOfDay, taipeiNow } from './model';

/** Today's date in Taiwan: the build date during prerender, then kept current (a page left open past midnight moves on). */
export function useToday(buildDate: string) {
  const n = useNow(buildDate);
  const key = `${n.getFullYear()}-${n.getMonth()}-${n.getDate()}`;
  return useMemo(() => startOfDay(n), [key]);
}

/** The visitor's list; empty during prerender. */
export function useSelection(sampleKeys: string[], valid?: Set<string>): Selection {
  const [sel, setSel] = useState<Selection>({ keys: [], sample: false });
  useEffect(() => {
    const read = () => setSel(readSelection(sampleKeys, valid));
    read();
    return onSelection(read);
  }, []);
  return sel;
}

/** The current time, refreshed every minute after hydration (build time during prerender). */
export function useNow(buildDate: string) {
  const [d, setD] = useState(() => new Date(buildDate + 'T00:00:00'));
  useEffect(() => { setD(taipeiNow()); const t = setInterval(() => setD(taipeiNow()), 60000); return () => clearInterval(t); }, []);
  return d;
}

/** The visitor's chosen 考區 per program key; empty during prerender. */
export function useSites(): Record<string, string> {
  const [s, setS] = useState<Record<string, string>>({});
  useEffect(() => { const r = () => setS(readSites()); r(); return onSites(r); }, []);
  return s;
}

/** Results status per program key; empty during prerender. */
export function useStatus(): Record<string, Status> {
  const [s, setS] = useState<Record<string, Status>>({});
  useEffect(() => { const r = () => setS(readStatus()); r(); return onStatus(r); }, []);
  return s;
}
/** Exam-card notes per program key; empty during prerender. */
export function useCards(): Record<string, Card> {
  const [s, setS] = useState<Record<string, Card>>({});
  useEffect(() => { const r = () => setS(readCards()); r(); return onCards(r); }, []);
  return s;
}
