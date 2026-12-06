import { useSelection } from '../lib/hooks';
import { toggleWithToast } from '../lib/toast';

type Variant = 'card' | 'round' | 'primary' | 'hero';

/** Add to / remove from 我的清單, with the site toast (specs/undo-toast.md). name is 「學校 系所組」, also used in the accessible name. */
export default function AddButton({ k, name, sampleKeys, variant = 'card' }: { k: string; name: string; sampleKeys: string[]; variant?: Variant }) {
  const sel = useSelection(sampleKeys);
  const on = sel.keys.includes(k);
  const onClick = () => toggleWithToast(sampleKeys, k, name);
  if (variant === 'round')
    return <button type="button" class={`gadd${on ? ' on' : ''}`} onClick={onClick} aria-pressed={on} aria-label={`將 ${name} ${on ? '移出' : '加入'}我的清單`} title={on ? '移出我的清單' : '加入我的清單'}>{on ? '✓' : '＋'}</button>;
  if (variant === 'hero')
    return <button type="button" class={`hbtn${on ? ' on' : ''}`} onClick={onClick} aria-pressed={on}>{on ? '✓ 已加入清單' : '＋ 加入我的清單'}</button>;
  if (variant === 'primary')
    return <button type="button" class={`btn${on ? '' : ' pri'}`} onClick={onClick} aria-pressed={on} aria-label={`${on ? '已加入' : '加入清單'}：${name}`}>{on ? '✓ 已加入' : '＋ 加入清單'}</button>;
  return <button type="button" class={`add${on ? ' on' : ''}`} onClick={onClick} aria-pressed={on}>{on ? '✓ 已加入清單' : '＋ 加入清單'}</button>;
}
