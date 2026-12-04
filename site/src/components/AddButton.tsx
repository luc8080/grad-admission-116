import { useSelection } from '../lib/hooks';
import { toggleKey } from '../lib/store';

type Variant = 'card' | 'round' | 'primary';

export default function AddButton({ k, sampleKeys, variant = 'card' }: { k: string; sampleKeys: string[]; variant?: Variant }) {
  const sel = useSelection(sampleKeys);
  const on = sel.keys.includes(k);
  const onClick = () => toggleKey(sampleKeys, k);
  if (variant === 'round')
    return <button class={`gadd${on ? ' on' : ''}`} onClick={onClick} aria-pressed={on} aria-label={on ? '移出我的清單' : '加入我的清單'} title={on ? '移出我的清單' : '加入我的清單'}>{on ? '✓' : '＋'}</button>;
  if (variant === 'primary')
    return <button class={`btn${on ? '' : ' pri'}`} onClick={onClick} aria-pressed={on}>{on ? '✓ 已在我的清單（點此移出）' : '＋ 加入我的清單'}</button>;
  return <button class={`add${on ? ' on' : ''}`} onClick={onClick} aria-pressed={on}>{on ? '✓ 已在我的清單' : '＋ 加入我的清單'}</button>;
}
