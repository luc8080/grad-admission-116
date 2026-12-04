import { useEffect, useState } from 'preact/hooks';
import { onSelection, readSelection, type Selection } from './store';
import { startOfDay } from './model';

/** Today's date: the build date during prerender, the visitor's local date after hydration. */
export function useToday(buildDate: string) {
  const [d, setD] = useState(() => startOfDay(new Date(buildDate + 'T00:00:00')));
  useEffect(() => { setD(startOfDay(new Date())); }, []);
  return d;
}

/** The visitor's list; during prerender it is the sample list. */
export function useSelection(sampleKeys: string[], valid?: Set<string>): Selection {
  const [sel, setSel] = useState<Selection>({ keys: sampleKeys, sample: true });
  useEffect(() => {
    const read = () => setSel(readSelection(sampleKeys, valid));
    read();
    return onSelection(read);
  }, []);
  return sel;
}
