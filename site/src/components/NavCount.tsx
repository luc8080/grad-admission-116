import { useEffect, useRef } from 'preact/hooks';
import { useSelection } from '../lib/hooks';

export default function NavCount({ sampleKeys }: { sampleKeys: string[] }) {
  const sel = useSelection(sampleKeys);
  const ref = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = ref.current;
    if (!el) return;
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }, [sel.keys.length]);
  if (!sel.keys.length) return null;
  return <span class="cnt" ref={ref} aria-label={`清單 ${sel.keys.length} 組`}>{sel.keys.length}</span>;
}
