// Static pages are prerendered on the build date; this re-marks route stations and countdowns for the visitor's today.
function mark() {
  const n = new Date(), t = new Date(n.getTime() + (n.getTimezoneOffset() + 480) * 60000); t.setHours(0, 0, 0, 0); // Taiwan's date
  const days = (iso: string) => Math.round((+new Date(iso + 'T00:00:00') - +t) / 864e5);
  document.querySelectorAll<HTMLElement>('[data-route]').forEach(r => {
    const lis = [...r.querySelectorAll<HTMLElement>('li[data-date]')];
    const next = lis.findIndex(li => days(li.dataset.date!) >= 0);
    lis.forEach((li, i) => { li.classList.toggle('is-past', next < 0 || i < next); li.classList.toggle('is-next', i === next); });
    const cd = r.closest('[data-cd-root]')?.querySelector<HTMLElement>('[data-cd]');
    if (!cd) return;
    const li = lis[next];
    if (!li) { cd.innerHTML = '<span class="cd-done">本年度招生日程已結束</span>'; return; }
    const n = days(li.dataset.date!);
    cd.querySelector('.cd-lab')!.textContent = li.querySelector('.lab')!.textContent;
    cd.querySelector('.cd-n')!.textContent = n === 0 ? '今天' : String(n);
    cd.querySelector('.cd-u')!.textContent = n === 0 ? '' : '天';
  });
}
mark();
