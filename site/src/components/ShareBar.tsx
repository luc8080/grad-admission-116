// Share a page: LINE, the system share sheet (when the browser has one), or copy the link. No tracking parameters.
import { useEffect, useState } from 'preact/hooks';

export default function ShareBar({ url, title, label = '分享' }: { url: string; title: string; label?: string }) {
  const [canShare, setCanShare] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function'); }, []);
  const copy = () => {
    const fail = () => setMsg('無法自動複製，請長按或選取網址複製');
    try { navigator.clipboard.writeText(url).then(() => setMsg('已複製連結'), fail); } catch { fail(); }
  };
  const share = () => { navigator.share({ title, url }).catch(() => { /* dismissed */ }); };
  return <div class="sharebar" role="group" aria-label={label}>
    <a class="btn line" href={`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener">傳到 LINE</a>
    {canShare && <button class="btn" type="button" onClick={share}>其他分享方式</button>}
    <button class="btn" type="button" onClick={copy}>複製連結</button>
    <span class="meta sb-msg" role="status">{msg}</span>
  </div>;
}
