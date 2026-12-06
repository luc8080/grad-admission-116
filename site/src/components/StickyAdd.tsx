import { useEffect, useState } from 'preact/hooks';
import AddButton from './AddButton';

/**
 * Program page on a phone (specs/add-flow.md ADD-05): once the hero's add button has scrolled off the screen, a bar above the
 * bottom tabs keeps it at hand; it hides again when the hero button is back in view. CSS hides it on wide screens.
 */
export default function StickyAdd({ k, name, sampleKeys }: { k: string; name: string; sampleKeys: string[] }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.querySelector('.ph-act');
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.bottom < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div class={`sticky-add${show ? ' show' : ''}`} aria-hidden={!show} inert={!show}>
    <span>{name}</span><AddButton k={k} name={name} sampleKeys={sampleKeys} variant="primary" /></div>;
}
