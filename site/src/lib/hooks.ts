import { useEffect, useState } from 'preact/hooks';
import { onSelection, onSites, readSelection, readSites, type Selection } from './store';
import { startOfDay } from './model';

/** Today's date: the build date during prerender, the visitor's local date after hydration. */
export function useToday(buildDate: string) {
  const [d, setD] = useState(() => startOfDay(new Date(buildDate + 'T00:00:00')));
  useEffect(() => { setD(startOfDay(new Date())); }, []);
  return d;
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
  useEffect(() => { setD(new Date()); const t = setInterval(() => setD(new Date()), 60000); return () => clearInterval(t); }, []);
  return d;
}

/** The visitor's chosen 考區 per program key; empty during prerender. */
export function useSites(): Record<string, string> {
  const [s, setS] = useState<Record<string, string>>({});
  useEffect(() => { const r = () => setS(readSites()); r(); return onSites(r); }, []);
  return s;
}
