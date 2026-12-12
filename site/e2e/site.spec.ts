import { expect, test, type Page } from '@playwright/test';

/** Open the 帶走這份清單 panel on /plan at one of its tabs. */
async function openTake(page: Page, tab: '傳給別人' | '我的其他裝置' | '行事曆') {
  await page.getByRole('button', { name: '帶走這份清單' }).click();
  await page.getByRole('button', { name: tab, exact: true }).click();
}

// Every test runs on one fixed day unless it sets its own, so sections that fold by date (specs/plan-phase.md) stay put.
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date('2026-12-06T10:00:00+08:00')); });

test('home shows a countdown and the season answer sheet', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.count .n')).toHaveText(/^\d+$/);
  await expect(page.locator('.bubbles .b')).toHaveCount(181);
  const jan26 = page.locator('.bubbles .b[data-i="86"]');
  await jan26.scrollIntoViewIfNeeded();
  await jan26.click();
  await expect(page.locator('.h-day')).toContainText('1/26');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.h-day')).toContainText('1/27');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.h-day')).toContainText('2/3');
  await expect(page.locator('.bubbles .b[data-i="94"]')).toBeFocused();
  await page.getByRole('button', { name: '下一個有事項的日子' }).click();
  await expect(page.locator('.h-day')).not.toContainText('當天沒有排定事項');
});

test('list filters by field and keeps the filter in the URL', async ({ page, isMobile }) => {
  await page.goto('/list');
  const items = page.locator('.item');
  await expect(items).toHaveCount(64);
  if (isMobile) await page.getByRole('button', { name: '篩選' }).click();
  await page.getByRole('button', { name: '臨床', exact: true }).click();
  await expect(page).toHaveURL(/f=%E8%87%A8%E5%BA%8A/);
  expect(await items.count()).toBeLessThan(64);
  for (const t of await items.locator('.tag').allTextContents()) expect(t).toBe('臨床');
});

test('list can show only programs still open for registration, soonest cutoff first', async ({ page, isMobile }) => {
  // While registration is open, the list sorts by registration cutoff without a sort param.
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00+08:00'));
  await page.goto('/list');
  await expect(page.locator('#sort')).toHaveValue('reg');
  await page.locator('#sort').selectOption('we');
  await expect(page).toHaveURL(/sort=we/);
  await page.locator('#sort').selectOption('reg');
  await expect(page).not.toHaveURL(/sort=/);
  if (isMobile) await page.getByRole('button', { name: '篩選' }).click();
  await page.getByRole('button', { name: '尚可報名', exact: true }).click();
  await expect(page).toHaveURL(/o=/);
  const subs = await page.locator('.item .i-sub').allTextContents();
  expect(subs.length).toBeGreaterThan(0);
  expect(subs.length).toBeLessThan(64);
  for (const t of subs) expect(t).not.toContain('截止');
  await page.getByRole('button', { name: '全部清除' }).click();
  await expect(page.locator('.item')).toHaveCount(64);
});

test('list sorts by exam date once registration is mostly over', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-02-20T10:00:00+08:00'));
  await page.goto('/list');
  await expect(page.locator('#sort')).toHaveValue('we');
});

test('Back undoes the last list filter, typing does not add history', async ({ page, isMobile }) => {
  await page.goto('/list');
  if (isMobile) await page.getByRole('button', { name: /^篩選/ }).click();
  await page.getByRole('button', { name: '臨床', exact: true }).click();
  await expect(page).toHaveURL(/f=/);
  await page.locator('#q').fill('台北');
  await expect(page).toHaveURL(/q=/);
  await page.goBack();
  await expect(page).not.toHaveURL(/f=/);
  await expect(page.locator('.item')).toHaveCount(64);
  await expect(page.locator('#q')).toHaveValue('');
});

test('a new visitor starts with an empty list and can add to it', async ({ page }) => {
  await page.goto('/plan');
  await expect(page.getByText('還沒有加入系所')).toBeVisible();
  await expect(page.locator('nav .cnt')).toHaveCount(0);
  await page.goto('/list?q=嘉義');
  await page.locator('.iadd').first().click();
  await expect(page.locator('nav .cnt')).toHaveText('1');
  await page.goto('/plan');
  await expect(page.locator('.mine li')).toHaveCount(1);
});

test('the clash sample opens as its own list', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: '看範例', exact: true }).click();
  await expect(page.getByRole('heading', { name: '撞期範例' })).toBeVisible();
  await expect(page.locator('.todo')).toContainText('筆試確認撞期 2 處');
  await expect(page.locator('.csum')).toHaveCount(0);
  await expect(page.locator('nav .cnt')).toHaveCount(0);
});

test('a shared list can be adopted', async ({ page }) => {
  await page.goto('/plan?l=ntu0488c-ntunhs5cf99');
  await expect(page.getByText('分享的清單（2 組）')).toBeVisible();
  await expect(page.locator('#clash .clash')).toHaveCount(1);
  await page.getByRole('button', { name: '採用這份清單' }).click();
  await expect(page.locator('nav .cnt')).toHaveText('2');
  await expect(page).toHaveURL(/\/plan$/);
});

test('program pages are indexable with dates and structured data', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  await expect(page).toHaveTitle(/台大 心理學系碩士班臨床心理學組/);
  await expect(page.locator('.route')).toContainText('1/30');
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent() || '{}');
  expect(ld['@graph'][0].startDate).toBe('2027-01-30');
  await page.locator('.ph-act').getByRole('button', { name: /加入清單|已加入清單/ }).click();
});

test('no horizontal scroll on any main page', async ({ page }) => {
  for (const path of ['/', '/list', '/plan', '/careers', '/report', '/guide', '/compare?l=ntu0488c-ccu65b03', '/subjects?t=%E6%99%AE%E9%80%9A%E5%BF%83%E7%90%86%E5%AD%B8', '/p/ntu0488c', '/s/ntu', '/english']) {
    await page.goto(path);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, path).toBeLessThanOrEqual(0);
  }
});

test('program page shows the route, scoring and share image', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  await expect(page.locator('.phero .route .st')).toHaveCount(5);
  await expect(page.locator('.phero .route .is-next')).toHaveCount(1);
  await expect(page.locator('.wkey')).toContainText('90%');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og\/ntu0488c\.png$/);
  await expect(page.locator('a.official')).toHaveAttribute('href', /^https:\/\/[^/]+\.edu\.tw/);
});

test('about page explains sources and corrections', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('heading', { name: '更正紀錄' })).toBeVisible();
  await page.getByText('「我的清單」與備考進度儲存在哪裡').click();
  await expect(page.getByText('只存在你的瀏覽器，不需註冊')).toBeVisible();
});

test('PLAN-10 progress checklist ticks persist and update the count', async ({ page }) => {
  await page.goto('/plan?l=ntu0488c-ntunhs5cf99');
  await page.getByRole('button', { name: '採用這份清單' }).click();
  const prog = page.locator('#progress .prog-n b');
  await expect(prog).toContainText(/^0/);
  await page.locator('.task input').first().check();
  await expect(prog).toContainText(/^1/);
  await page.reload();
  await expect(page.locator('.task input').first()).toBeChecked();
  await page.goto('/');
  await expect(page.locator('.me-big')).toContainText('1／');
});

test('careers page shows licence statistics with sources', async ({ page }) => {
  await page.goto('/careers');
  await expect(page.getByRole('heading', { name: '出路與執照', level: 1 })).toBeVisible();
  const chart = page.locator('.ch-plot svg').first();
  await chart.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island:has(.ch-plot)').first()).not.toHaveAttribute('ssr');
  await chart.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.ch-tip').first()).toBeVisible();
  await expect(page.locator('#sources')).toContainText('考選部');
  await expect(page.locator('#sources')).toContainText('衛生福利部');
  await page.goto('/p/ntu0488c');
  await expect(page.locator('#main').getByRole('link', { name: '出路與執照' })).toBeVisible();
});

test('home states what the site offers under the new name', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/心理碩士班考季/);
  await expect(page.locator('.h-pitch h1')).toBeVisible();
  await expect(page.locator('.brand')).toHaveText(/心理碩士班考季/);
});

test('program page can be shared to LINE', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  const line = page.getByRole('link', { name: '傳到 LINE' });
  await expect(line).toHaveAttribute('href', /^https:\/\/social-plugins\.line\.me\/lineit\/share\?url=https%3A%2F%2F.+%2Fp%2Fntu0488c$/);
});

test('report page offers GitHub when the form is not configured', async ({ page }) => {
  test.skip(process.env.PUBLIC_REPORT_FORM === 'test', 'built with the form on');
  await page.goto('/report?k=ntu0488c');
  await expect(page.getByRole('heading', { name: '線上表單準備中' })).toBeVisible();
  await expect(page.getByRole('link', { name: '在 GitHub 回報' })).toHaveAttribute('href', /github\.com\/.+\/issues\/new/);
  await expect(page.getByRole('button', { name: '送出回報' })).toHaveCount(0);
});

// Run with a build made under PUBLIC_REPORT_FORM=test (or a real site key): PUBLIC_REPORT_FORM=test npm run build && PUBLIC_REPORT_FORM=test npx playwright test
test('report form validates and submits without an account', async ({ page }) => {
  test.skip(process.env.PUBLIC_REPORT_FORM !== 'test', 'form is off in this build');
  await page.route('https://challenges.cloudflare.com/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile={render:(el,o)=>{setTimeout(()=>o.callback("tok"),0);return "w"},reset(){}}' }));
  let sent: any = null;
  await page.route('**/api/report', async r => { sent = r.request().postDataJSON(); await r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, number: 7, url: 'https://github.com/luc8080/grad-admission-116/issues/7' }) }); });
  await page.goto('/report?k=ntu0488c');
  const prog = page.getByLabel('學校與系所組');
  await expect(prog).toHaveValue(/^台大 /);
  await page.getByLabel('哪裡有誤').fill('筆試日期應為 1/30，網站寫成 1/31。');
  await page.getByLabel('官方來源網址').fill('https://www.ptt.cc/x');
  await page.getByRole('button', { name: '送出回報' }).click();
  await expect(page.locator('#rf-e-source')).toContainText('官方網址');
  expect(sent).toBeNull();
  await page.getByLabel('官方來源網址').fill('https://www.aca.ntu.edu.tw/x.pdf');
  await page.getByRole('button', { name: '送出回報' }).click();
  await expect(page.getByRole('heading', { name: '已收到，謝謝你' })).toBeVisible();
  expect(sent).toMatchObject({ token: 'tok', source: 'https://www.aca.ntu.edu.tw/x.pdf' });
});

test('guide groups programs by background requirement and the list can filter by it', async ({ page, isMobile }) => {
  await page.goto('/guide');
  const n = async (id: string) => page.locator(`#${id} .glist li`).count();
  const [a, b, c] = [await n('open'), await n('remedial'), await n('threshold')];
  expect(a + b + c).toBe(64);
  await page.goto('/p/ntu0488c');
  await expect(page.locator('.reqs')).toContainText('跨考生');
  await page.goto('/list');
  if (isMobile) await page.getByRole('button', { name: /^篩選/ }).click();
  await page.getByRole('button', { name: '報考前有條件' }).click();
  await expect(page.locator('.lede b')).toHaveText(String(c));
  await expect(page).toHaveURL(/b=/);
});

test('program pages show official admission statistics or say none were published', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  await expect(page.locator('.stbl')).toBeVisible();
  await expect(page.locator('.stbl thead')).toContainText('最低錄取分數');
  await page.goto('/list?q=輔仁');
  await page.locator('.item h3 a').first().click();
  await expect(page.locator('#stats + p')).toContainText('沒有找到');
});

test('past papers link to the official page, or say they are not public', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  await expect(page.locator('.pp a').first()).toHaveAttribute('href', /^https:\/\/exam\.lib\.ntu\.edu\.tw\//);
  await expect(page.locator('.pp a').nth(1)).toHaveText('腦與心智科學研究所考古題');
  await page.goto('/s/nthu');
  await expect(page.locator('.pp')).toContainText('試題不公開');
});

test('subjects page lists programs a set of subjects covers, and those one subject short', async ({ page }) => {
  await page.goto('/subjects');
  await expect(page.locator('#main')).toContainText('科目旁的數字');
  await page.getByRole('button', { name: '普心＋研究法', exact: true }).click();
  await expect(page).toHaveURL(/t=/);
  const status = page.getByRole('status').filter({ hasText: '考科都在範圍內' });
  await expect(status).toBeVisible();
  await expect(status).toContainText('只差一類科目');
  await expect(page.locator('#no-exam li').first()).toBeVisible();
  // A program page links here with its own subjects selected.
  await page.goto('/list');
  await page.locator('.item h3 a').first().click();
  const more = page.getByRole('link', { name: /準備同樣的科目/ });
  if (await more.count()) { await more.click(); await expect(page.locator('.chip[aria-pressed="true"]').first()).toBeVisible(); }
});

test('programs can be compared side by side and the choice stays in the URL', async ({ page }) => {
  await page.goto('/compare?l=ntu0488c');
  await expect(page.locator('.cmp-t thead th')).toHaveCount(2);
  const pick = page.getByRole('combobox', { name: '加入比較' });
  const second = await pick.locator('option').nth(1).getAttribute('value');
  await pick.selectOption(second!);
  await expect(page).toHaveURL(new RegExp(`l=ntu0488c-${second}`));
  await expect(page.locator('.cmp-t thead th')).toHaveCount(3);
  await expect(page.locator('.cmp-t tbody')).toContainText('成績比重');
  await page.getByRole('button', { name: /從比較移除/ }).first().click();
  await expect(page.locator('.cmp-t thead th')).toHaveCount(2);
});

test('my list warns about exams that need travel and prints as an answer sheet', async ({ page }) => {
  await page.goto('/plan?l=ntnuc03c0-ccu65b03-ndhu3dd96-ncyu6f2bd&sample=1');
  const cards = page.locator('#travel .trip');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('中正選台北考區');
  await expect(cards.nth(1)).toContainText('40 分鐘');
  await expect(page.locator('.psheet')).toBeHidden();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.psheet')).toBeVisible();
  await expect(page.locator('.psheet .ps-t tbody tr').first()).toBeVisible();
  await expect(page.locator('#travel')).toBeHidden();
});

test('SITE-03 SITE-05 program page states where the written exam is held and when the 考區 locks', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  await expect(page.locator('#req').locator('xpath=following-sibling::div[1]')).toContainText('台北、台南考區擇一（完成報名後不能更改；口試仍在本校）');
  await page.goto('/p/ncue8b311');
  const box = page.locator('#req').locator('xpath=following-sibling::div[1]');
  await expect(box).toContainText('彰化、新北兩個考區（簡章未寫明怎麼選，請洽招生組');
  await expect(box).not.toContainText('擇一');
});

test('SITE-06 /plan 考區 menu says 報名時選定 for 台大 but not for 彰師', async ({ page }) => {
  await page.goto('/plan');
  await page.evaluate(() => { localStorage.setItem('ga116.sel', JSON.stringify(['ntu0488c', 'ncue8b311'])); localStorage.removeItem('ga116.site'); });
  await page.reload();
  const ntu = page.getByLabel(/^台大 .*臨床.*筆試考區$/);
  const ncue = page.getByLabel(/^彰師大 .*筆試考區$/);
  await expect(ntu.locator('option', { hasText: '台南' })).toHaveText('台南（報名時選定）');
  await expect(ncue.locator('option', { hasText: '新北' })).toHaveText('新北');
});

test('choosing a 考區 in my list removes the travel warning it avoids', async ({ page }) => {
  await page.goto('/plan');
  await page.evaluate(() => { localStorage.setItem('ga116.sel', JSON.stringify(['ncku08375', 'nthu6487f'])); localStorage.removeItem('ga116.site'); });
  await page.reload();
  await expect(page.locator('#travel')).toContainText('選台北考區');
  await page.locator('.a-list').getByLabel('筆試考區').selectOption('台北');
  await expect(page.locator('#travel')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.a-list').getByLabel('筆試考區')).toHaveValue('台北');
});

test('two groups of one school with the same paper at one time are a clash', async ({ page }) => {
  await page.goto('/plan');
  const keys = await page.evaluate(async () => ((await (await fetch('/data.json')).json()) as { P: any[] }).P.filter((p: any) => p.c === 'ntu').slice(0, 2).map((p: any) => p.k));
  await page.evaluate(k => localStorage.setItem('ga116.sel', JSON.stringify(k)), keys);
  await page.reload();
  await expect(page.locator('#clash .clash').first()).toContainText('同校同科同時段');
});

test('compare says when the list has more groups than fit side by side', async ({ page }) => {
  await page.goto('/compare');
  const keys = await page.evaluate(async () => ((await (await fetch('/data.json')).json()) as { P: any[] }).P.slice(0, 6).map((p: any) => p.k));
  await page.goto(`/compare?l=${keys.join('-')}`);
  await expect(page.locator('.cmp-t thead th[data-f]')).toHaveCount(4);
  await expect(page.getByRole('status')).toContainText('一次最多並排 4 組');
});

test('a move link carries the list, ticks and 考區 to another browser', async ({ page, browser }) => {
  await page.goto('/plan');
  await page.evaluate(() => { localStorage.setItem('ga116.sel', JSON.stringify(['ncku08375', 'nthu6487f'])); localStorage.setItem('ga116.site', JSON.stringify({ ncku08375: '台北' })); localStorage.removeItem('ga116.done'); });
  await page.reload();
  await page.locator('#progress .task input').first().check();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await openTake(page, '我的其他裝置');
  await page.getByRole('button', { name: '複製轉移連結' }).click();
  await expect(page.locator('#move [role=status]')).toContainText('已複製');
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toMatch(/\/plan#move=[A-Za-z0-9_-]+$/);

  const other = await (await browser.newContext()).newPage();
  await other.clock.setFixedTime(new Date('2026-12-06T10:00:00+08:00'));
  await other.goto(url.replace(/^https?:\/\/[^/]+/, ''));
  await expect(other.getByRole('heading', { name: '匯入清單' })).toBeVisible();
  await expect(other.locator('.banner b')).toContainText('2 組系所、1 項已完成的步驟、1 個考區選擇');
  await other.getByRole('button', { name: '匯入', exact: true }).click();
  await expect(other.getByRole('heading', { name: '我的清單' })).toBeVisible();
  await expect(other.locator('#travel')).toHaveCount(0);
  await expect(other.locator('#progress .task input:checked')).toHaveCount(1);
  expect(new URL(other.url()).hash).toBe('');
});

test('my list warns when one school wants an answer before another announces', async ({ page }) => {
  await page.goto('/plan');
  const keys = await page.evaluate(async () => {
    const P = ((await (await fetch('/data.json')).json()) as { P: any[] }).P;
    return [P.find((p: any) => p.c === 'fju' && p.p.includes('心理學系'))!.k, P.find((p: any) => p.c === 'nthu')!.k];
  });
  await page.evaluate(k => localStorage.setItem('ga116.sel', JSON.stringify(k)), keys);
  await page.reload();
  const sec = page.locator('#offers');
  await expect(sec.locator('.clash')).toHaveCount(1);
  await expect(sec.locator('.clash')).toContainText('輔大要先決定');
  await expect(sec.locator('.clash')).toContainText('清大（4/2 放榜）');
  await sec.locator('summary').click();
  await expect(sec.locator('.rules h3')).toHaveCount(2);
});

test('PLAN-11 letters due soon are flagged in 要處理的事, and the list filters by letters', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00+08:00'));
  await page.goto('/plan');
  const k = await page.evaluate(async () => ((await (await fetch('/data.json')).json()) as { P: any[] }).P.find((p: any) => p.c === 'nycu' && p.p.includes('神經')).k);
  await page.evaluate(k => localStorage.setItem('ga116.sel', JSON.stringify([k])), k);
  await page.reload();
  // PLAN-11: the letter is a row of 要處理的事, not a separate alert.
  await expect(page.locator('.todo .rec')).toContainText('12/16 17:00');
  await expect(page.locator('.todo .rec')).toContainText('剩 11 天');
  await expect(page.locator('.rec-alert')).toHaveCount(0);
  await page.goto('/list?r=%E9%9C%80%E6%8E%A8%E8%96%A6%E4%BF%A1');
  await expect(page.locator('.lede b')).toHaveText('12');
});

test('my list adds up fees, and trips once a starting city and fares are given', async ({ page }) => {
  await page.goto('/plan');
  const ks = await page.evaluate(async () => { const P = ((await (await fetch('/data.json')).json()) as { P: any[] }).P;
    return [P.find((p: any) => p.c === 'ntu' && p.p.includes('臨床')).k, P.find((p: any) => p.c === 'ncku' && p.p.includes('行為')).k]; });
  await page.evaluate(k => { localStorage.setItem('ga116.sel', JSON.stringify(k)); localStorage.removeItem('ga116.cost'); }, ks);
  await page.reload();
  const sec = page.locator('#cost');
  await expect(sec.locator('tfoot')).toContainText('2,800 元');
  await sec.getByLabel('從哪裡出發').selectOption('台北');
  await expect(sec).toContainText('筆試：1 趟，約住 1 晚');
  await sec.getByLabel('跨區來回交通').fill('1000');
  await sec.getByLabel('住宿').fill('1500');
  await expect(sec.locator('.cost-sum')).toContainText('筆試階段約 5,300 元');
  await page.reload();
  await expect(sec.getByLabel('從哪裡出發')).toHaveValue('台北');
});

test('my list flags interviews the same day in two cities', async ({ page }) => {
  await page.goto('/plan');
  const ks = await page.evaluate(async () => { const P = ((await (await fetch('/data.json')).json()) as { P: any[] }).P;
    return [P.find((p: any) => p.c === 'nthu' && p.p.includes('甲組')).k, P.find((p: any) => p.c === 'ntu' && p.p.includes('臨床')).k]; });
  await page.evaluate(k => localStorage.setItem('ga116.sel', JSON.stringify(k)), ks);
  await page.reload();
  const sec = page.locator('#ivclash');
  await expect(sec.locator('.clash')).toHaveCount(1);
  await expect(sec).toContainText('同日兩地');
  await expect(sec).toContainText('新竹和台北');
  const more = page.getByRole('button', { name: /顯示其餘/ });
  if (await more.count()) await more.click();
  await expect(page.locator('#progress a.badge', { hasText: '口試撞期' })).toHaveCount(2);
});

test('my list shows the next 8 steps first and the rest on request', async ({ page }) => {
  await page.goto('/plan');
  const ks = await page.evaluate(async () => ((await (await fetch('/data.json')).json()) as { P: any[] }).P.filter((p: any) => ['ntu', 'nthu', 'nccu', 'fju'].includes(p.c)).slice(0, 6).map((p: any) => p.k));
  await page.evaluate(k => localStorage.setItem('ga116.sel', JSON.stringify(k)), ks);
  await page.reload();
  await expect(page.locator('#progress .task')).toHaveCount(8);
  await page.getByRole('button', { name: /顯示其餘/ }).click();
  expect(await page.locator('#progress .task').count()).toBeGreaterThan(8);
});

test('school and program pages show enrolment, waitlist and withdrawal rules', async ({ page }) => {
  await page.goto('/s/cgu');
  await expect(page.locator('#enrol')).toContainText('報到方式');
  await page.goto('/p/' + await page.evaluate(async () => ((await (await fetch('/data.json')).json()) as { P: any[] }).P.find((p: any) => p.c === 'nthu').k));
  await expect(page.locator('#enrol')).toContainText('備取遞補');
  await expect(page.locator('.tl')).toContainText('報到（若錄取）');
});

test('shared and compare links keep the list in the fragment, and old ?l= links still open', async ({ page }) => {
  await page.goto('/plan');
  await page.evaluate(() => localStorage.setItem('ga116.sel', JSON.stringify(['ncku08375', 'nthu6487f'])));
  await page.reload();
  await openTake(page, '傳給別人');
  await expect(page.getByLabel('分享網址')).toHaveValue(/\/plan#l=ncku08375-nthu6487f$/);
  await expect(page.getByRole('link', { name: '並排比較' })).toHaveAttribute('href', '/compare#l=ncku08375-nthu6487f');
  const other = await (await page.context().browser()!.newContext()).newPage();
  const asked: string[] = [];
  other.on('request', r => asked.push(r.url()));
  await other.goto('/plan#l=ncku08375-nthu6487f');
  await expect(other.getByRole('heading', { name: '分享的清單' })).toBeVisible();
  expect(asked.some(u => u.includes('ncku08375'))).toBe(false);
  await other.goto('/plan?l=ncku08375-nthu6487f');
  await expect(other.getByRole('heading', { name: '分享的清單' })).toBeVisible();
  await other.goto('/compare#l=ncku08375-nthu6487f');
  await expect(other.locator('main')).toContainText('成大');
});

test('the one-off .ics is made in the browser without asking the server', async ({ page }) => {
  await page.goto('/plan');
  await page.evaluate(() => localStorage.setItem('ga116.sel', JSON.stringify(['ncku08375'])));
  await page.reload();
  const asked: string[] = [];
  page.on('request', r => asked.push(r.url()));
  await openTake(page, '行事曆');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '下載一次性的 .ics 檔' }).click()]);
  expect(dl.suggestedFilename()).toBe('grad-admission-116.ics');
  const body = await (await import('node:fs')).promises.readFile((await dl.path())!, 'utf8');
  expect(body.startsWith('BEGIN:VCALENDAR')).toBe(true);
  expect(asked.some(u => u.includes('/ics'))).toBe(false);
});

test('an import that cannot be saved keeps the import screen', async ({ page, browser }) => {
  await page.goto('/plan');
  await page.evaluate(() => localStorage.setItem('ga116.sel', JSON.stringify(['ncku08375'])));
  await page.reload();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await openTake(page, '我的其他裝置');
  await page.getByRole('button', { name: '複製轉移連結' }).click();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; });
  const other = await ctx.newPage();
  await other.goto(url.replace(/^https?:\/\/[^/]+/, ''));
  await other.getByRole('button', { name: '匯入', exact: true }).click();
  await expect(other.getByRole('alert')).toContainText('無法儲存');
  await expect(other.getByRole('heading', { name: '匯入清單' })).toBeVisible();
  expect(new URL(other.url()).hash).toMatch(/^#move=/);
});

test('a shared list follows fragment changes, and in-page links keep it', async ({ page }) => {
  await page.goto('/plan#l=ncku08375-nthu6487f');
  await expect(page.getByRole('heading', { name: '分享的清單' })).toBeVisible();
  await expect(page.locator('.mine li')).toHaveCount(2);
  await page.evaluate(() => { location.hash = '#l=ncku08375'; });
  await expect(page.locator('.mine li')).toHaveCount(1);
  await page.locator('.jump a').first().click();
  expect(new URL(page.url()).hash).toBe('#l=ncku08375');
  await page.goto('/compare#l=ncku08375-nthu6487f');
  await page.evaluate(() => { location.hash = '#l=ncku08375'; });
  await expect(page.getByRole('button', { name: /從比較移除/ })).toHaveCount(1);
});

test('an import that fails halfway puts the old list back', async ({ page, browser }) => {
  await page.goto('/plan');
  await page.evaluate(() => localStorage.setItem('ga116.sel', JSON.stringify(['ncku08375'])));
  await page.reload();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await openTake(page, '我的其他裝置');
  await page.getByRole('button', { name: '複製轉移連結' }).click();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('ga116.sel')) localStorage.setItem('ga116.sel', JSON.stringify(['nthu6487f']));
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) { if (k === 'ga116.site') throw new Error('full'); return set.call(this, k, v); };
  });
  const other = await ctx.newPage();
  await other.goto(url.replace(/^https?:\/\/[^/]+/, ''));
  await other.getByRole('button', { name: '匯入', exact: true }).click();
  await expect(other.getByRole('alert')).toContainText('無法儲存');
  expect(await other.evaluate(() => localStorage.getItem('ga116.sel'))).toBe('["nthu6487f"]');
});

test('my list shows the whole season on one axis, with clash days and enrolment cutoffs', async ({ page }) => {
  await page.goto('/plan');
  await page.evaluate(() => localStorage.setItem('ga116.sel', JSON.stringify(['ncku08375', 'nthu6487f'])));
  await page.reload();
  await expect(page.locator('#season .sc-row')).toHaveCount(2);
  await expect(page.locator('#season .en').first()).toHaveAttribute('aria-label', /報到截止/);
  await page.goto('/plan');
  const ks = await page.evaluate(async () => ((await (await fetch('/data.json')).json()) as { P: any[] }).P.filter((p: any) => p.c === 'ntu').slice(0, 2).map((p: any) => p.k));
  await page.evaluate(k => localStorage.setItem('ga116.sel', JSON.stringify(k)), ks);
  await page.reload();
  await expect(page.locator('#season .sc-band.x')).toHaveCount(1);
});

test('program page charts applicants and admit rate over the years', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  await expect(page.locator('.st-charts figure')).toHaveCount(2);
  await expect(page.locator('.st-charts figcaption').first()).toContainText('報名人數');
});

test('the list says when a registration window has not opened yet', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T04:00:00Z'));
  await page.goto('/list?q=%E9%8A%98%E5%82%B3');
  await expect(page.locator('.item').first()).toContainText('1/6 09:00 起開放報名');
  await page.goto('/');
  await expect(page.locator('.stat-sub')).toContainText('尚未開放');
});

test('marking a result adds enrolment, folds what no longer applies, and is kept in this browser', async ({ page }) => {
  await page.goto('/plan');
  await page.evaluate(() => localStorage.setItem('ga116.sel', JSON.stringify(['nthu6487f'])));
  await page.reload();
  const pick = page.getByLabel(/的結果$/);
  await pick.selectOption({ label: '正取' });
  expect(await page.evaluate(() => localStorage.getItem('ga116.status'))).toContain('admit');
  const more = page.getByRole('button', { name: /顯示其餘/ });
  if (await more.isVisible()) await more.click();
  await expect(page.locator('#progress')).toContainText('完成錄取報到');
  await pick.selectOption({ label: '初試未通過' });
  if (await more.isVisible()) await more.click();
  await expect(page.locator('#progress')).not.toContainText('完成錄取報到');
  await expect(page.locator('#progress .task').filter({ hasText: /口試$|^.*\s口試/ })).toHaveCount(0);
  await expect(page.locator('#offers tr.gone')).toHaveCount(1);
});

test('the exam card keeps the room typed in and prints it', async ({ page }) => {
  await page.goto('/plan');
  await page.evaluate(() => localStorage.setItem('ga116.sel', JSON.stringify(['nthu6487f'])));
  await page.reload();
  const room = page.locator('#card input').first();
  await room.fill('綜合三館 302');
  // A re-render while the box still has focus (scrolling moves the section bar, the clock ticks every minute)
  // used to put the old value back before it was saved: typing must be saved as it happens, no blur needed.
  await page.mouse.wheel(0, 3000);
  await page.mouse.wheel(0, -6000);
  await page.waitForTimeout(300);
  await expect(room).toHaveValue('綜合三館 302');
  await page.reload();
  await expect(page.locator('#card input').first()).toHaveValue('綜合三館 302');
  await expect(page.locator('.pcard')).toContainText('綜合三館 302');
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => document.body.classList.add('print-card'));
  await expect(page.locator('.pcard')).toBeVisible();
  await expect(page.locator('.psheet')).toBeHidden();
});

test('WAIT-07 WAIT-09 marking 備取 shows the waitlist registration and what to do once a place opens', async ({ page }) => {
  await page.goto('/plan');
  await page.evaluate(() => { localStorage.setItem('ga116.sel', JSON.stringify(['cycu05558', 'nthu6487f'])); localStorage.removeItem('ga116.status'); localStorage.removeItem('ga116.done'); });
  await page.reload();
  await expect(page.locator('#offers')).toContainText('若備取：3/24 17:00 前正、備取生網路登錄就讀意願');
  await expect(page.locator('#offers')).toContainText('若備取：免登記，等學校通知');
  await expect(page.locator('#offers')).not.toContainText('遞補上');
  await page.locator('#offers tr').filter({ hasText: '中原' }).locator('select.st-pick').selectOption('wait');
  await expect(page.locator('.toast')).toContainText('中原的遞補步驟');
  await expect(page.locator('#offers tr').filter({ hasText: '中原' })).toContainText('遞補上、報到後改標「已報到」');
  await page.locator('#progress').getByRole('button', { name: /顯示其餘/ }).click();
  await expect(page.locator('#progress')).toContainText('正、備取生網路登錄就讀意願');
  await page.locator('#offers tr').filter({ hasText: '中原' }).locator('select.st-pick').selectOption('admit');
  await expect(page.locator('#offers tr').filter({ hasText: '中原' })).not.toContainText('遞補上');
});

test('WAIT-07 a group marked 未錄取 drops its 若備取 line', async ({ page }) => {
  await page.goto('/plan');
  await page.evaluate(() => { localStorage.setItem('ga116.sel', JSON.stringify(['nccu4c760'])); localStorage.removeItem('ga116.status'); });
  await page.reload();
  const row = page.locator('#offers tr').filter({ hasText: '政大' });
  await expect(row).toContainText('若備取：4/13 17:00 前上網登記報到意願；遞補作業至 8/31');
  await row.locator('select.st-pick').selectOption('out');
  await expect(row).not.toContainText('若備取');
});

test('WAIT-05 WAIT-06 WAIT-12 program pages state the 備取 registration, or that there is none or no date', async ({ page }) => {
  await page.goto('/p/nccu4c760');
  await expect(page.locator('#enrol')).toContainText('2/25 14:00–4/13 17:00 上網登記報到意願');
  await expect(page.locator('#enrol')).toContainText('遞補作業至 8/31');
  await page.goto('/p/nthu6487f');
  await expect(page.locator('#enrol')).toContainText('備取免登記，等學校通知');
  await page.goto('/p/nutn7b2c6');
  await expect(page.locator('#enrol')).toContainText('網路報到意願登記（簡章未載日期）');
  await expect(page.locator('#enrol')).not.toContainText('簡章未載備取登記步驟');
});

test('QUERY-06 輔大 school page says 查詢應考號碼 and never asks to print', async ({ page }) => {
  await page.goto('/s/fju');
  const box = page.locator('#dates');
  await expect(box).toContainText('查詢應考號碼');
  await expect(box).toContainText('帶身分證件正本應試');
  await expect(box).not.toContainText('請自行列印');
  await expect(box).not.toContainText('考試前印好');
  await page.goto('/s/ntu');
  await expect(page.locator('#dates')).toContainText('列印准考證');
});

test('LINK-01 LINK-03 中原 marked 正取 links its 報到 system and says what is still owed; 清大 gets no link', async ({ page }) => {
  await page.goto('/plan');
  await page.evaluate(() => { localStorage.setItem('ga116.sel', JSON.stringify(['cycu05558', 'nthu6487f'])); localStorage.setItem('ga116.status', JSON.stringify({ cycu05558: 'admit', nthu6487f: 'admit' })); localStorage.removeItem('ga116.done'); });
  await page.reload();
  await expect(page.locator('#progress .task').first()).toBeVisible();
  const more = page.locator('#progress').getByRole('button', { name: /顯示其餘/ });
  if (await more.count()) await more.click();
  const cy = page.locator('#progress .task').filter({ hasText: '中原 完成錄取報到' });
  await expect(cy.locator('a.go')).toHaveAttribute('href', 'https://icare.cycu.edu.tw');
  await expect(cy).toContainText('線上完成後仍要：');
  await expect(page.locator('#progress .task').filter({ hasText: '清大 完成錄取報到' }).locator('a.go')).toHaveCount(0);
});

/** Put these groups (and optionally results) on my list, at a given Taipei time. */
async function myList(page: Page, keys: string[], when: string, status?: Record<string, string>) {
  await page.clock.setFixedTime(new Date(`${when}+08:00`));
  await page.goto('/plan');
  await page.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem('ga116.sel', JSON.stringify(k)); if (s) localStorage.setItem('ga116.status', JSON.stringify(s)); }, [keys, status] as const);
  await page.reload();
}

test('PLAN-08 PLAN-09 sections whose time is past fold after the others, and a link opens them', async ({ page }) => {
  await myList(page, ['ntu0488c'], '2027-02-10T10:00:00');
  const folded = page.locator('.fold-d summary');
  await expect(folded.filter({ hasText: '報考花費' })).toContainText('報名費合計');
  await expect(folded.filter({ hasText: '筆試時段' })).toContainText('筆試已結束');
  await expect(page.locator('#cost')).toBeHidden();
  await expect(page.locator('.pj')).not.toContainText('報考花費');
  await expect(page.locator('.pj')).toContainText('備考進度');
  // The marked link is the open section that sits at the top of the screen, under the sticky bar.
  await page.evaluate(() => document.getElementById('progress')!.scrollIntoView({ block: 'start' }));
  await expect(page.locator('.pj a[aria-current="true"]')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => { const id = document.querySelector('.pj a[aria-current="true"]')!.getAttribute('href')!.slice(1);
    const r = document.getElementById(id)!.getBoundingClientRect(); return r.top < innerHeight * 0.45 && r.bottom > 120; })).toBe(true);
  await page.goto('/plan#cost');
  await expect(page.locator('#cost')).toBeVisible();
  await expect(page.locator('#cost')).toBeInViewport();
});

test('PLAN-07 整季總覽、備考進度、放榜與報到 never fold', async ({ page }) => {
  await myList(page, ['ntu0488c', 'ccu65b03'], '2027-06-30T10:00:00');
  for (const id of ['season', 'progress', 'offers']) await expect(page.locator(`.a-main > #${id}`)).toBeVisible();
});

test('PLAN-12 the travel fix button is only in 要處理的事', async ({ page }) => {
  await myList(page, ['ncku08375', 'nthu6487f'], '2026-12-06T10:00:00');
  await expect(page.locator('#travel')).toContainText('選台北考區就能避開');
  await expect(page.locator('#travel button')).toHaveCount(0);
  await expect(page.locator('.todo button', { hasText: '改選台北考區' })).toBeVisible();
});

test('PLAN-13 a group with two 考區 and none chosen gets a row to pick it', async ({ page }) => {
  await myList(page, ['ntu0488c'], '2026-12-06T10:00:00');
  await expect(page.locator('.site-todo')).toContainText('台大');
  await page.getByLabel(/^選擇 台大 .*的筆試考區$/).selectOption('台南');
  await expect(page.locator('.site-todo')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('ga116.site'))).toContain('台南');
  await myList(page, ['ntu0488c'], '2027-02-10T10:00:00');
  await expect(page.locator('.site-todo')).toHaveCount(0);
});

test('PLAN-21 once registration has closed, 考區 can only be recorded, not changed', async ({ page }) => {
  const keys = ['ccu65b03', 'ntu0488c', 'nthu6487f', 'ncku08375'];
  await myList(page, keys, '2026-12-06T10:00:00');
  await expect(page.locator('.todo')).toContainText('成大改選台北考區');
  await expect(page.locator('#travel')).toContainText('就能避開');
  await myList(page, keys, '2027-01-21T10:00:00');
  await expect(page.locator('.todo')).not.toContainText('改選');
  await expect(page.locator('#travel')).not.toContainText('就能避開');
  await expect(page.locator('.todo li').filter({ hasText: '交通' }).getByRole('link', { name: '看細節' })).toBeVisible();
  await expect(page.getByLabel(/^記下 中正 .*的筆試考區$/)).toBeVisible();
  await expect(page.locator('.site-todo').first()).toContainText('記下報名時選的考區');
});

test('PLAN-14 once results are out, an unmarked group gets a row to mark it', async ({ page }) => {
  await myList(page, ['ccu65b03'], '2027-03-11T10:00:00');
  await expect(page.locator('.res-todo')).toHaveCount(0);
  await myList(page, ['ccu65b03'], '2027-03-12T10:00:00');
  await expect(page.locator('.res-todo')).toContainText('3/12');
  await page.getByLabel(/^標記 中正 .*的結果$/).selectOption({ label: '正取' });
  await expect(page.locator('.res-todo')).toHaveCount(0);
  await expect(page.locator('.toast')).toContainText('報到步驟已加進備考進度');
  expect(await page.evaluate(() => localStorage.getItem('ga116.status'))).toContain('admit');
});

test('PLAN-15 a two-stage group marked 初試通過 comes back once the final list is out', async ({ page }) => {
  await myList(page, ['nthu6487f'], '2027-03-05T10:00:00');
  await expect(page.locator('.res-todo')).toContainText('初試已放榜');
  await myList(page, ['nthu6487f'], '2027-04-01T10:00:00', { nthu6487f: 'pass1' });
  await expect(page.locator('.res-todo')).toHaveCount(0);
  await myList(page, ['nthu6487f'], '2027-04-02T10:00:00', { nthu6487f: 'pass1' });
  await expect(page.locator('.res-todo')).toContainText('4/2');
  await expect(page.locator('.res-todo option', { hasText: '初試通過' })).toHaveCount(0);
});

test('PLAN-16 a calendar subscribed before the list changed is flagged until subscribed again', async ({ page }) => {
  await myList(page, ['ntu0488c'], '2026-12-06T10:00:00');
  await expect(page.locator('.sub-todo')).toHaveCount(0);
  await openTake(page, '行事曆');
  await page.getByRole('button', { name: '複製訂閱網址' }).click();
  await expect(page.locator('.sub-todo')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('ga116.sel', JSON.stringify(['ntu0488c', 'ccu65b03'])));
  await page.reload();
  await page.getByRole('button', { name: '重新訂閱' }).click();
  await expect(page.locator('#subscribe')).toBeVisible();
  await page.getByRole('button', { name: '複製訂閱網址' }).click();
  await expect(page.locator('.sub-todo')).toHaveCount(0);
});

test('PLAN-20 subscribing again in another tab clears the calendar row here without a reload', async ({ page, context }) => {
  await myList(page, ['ntu0488c', 'ccu65b03'], '2026-12-06T10:00:00');
  await page.evaluate(() => localStorage.setItem('ga116.subscribed', 'ntu0488c'));
  await page.reload();
  await expect(page.locator('.sub-todo')).toHaveCount(1);
  const other = await context.newPage();
  await other.goto('/plan');
  await openTake(other, '行事曆');
  await other.getByRole('button', { name: '複製訂閱網址' }).click();
  await expect(page.locator('.sub-todo')).toHaveCount(0);
  // And back: the other tab's list changes, so this one's subscription is old again.
  await other.evaluate(() => localStorage.setItem('ga116.subscribed', 'ntu0488c'));
  await expect(page.locator('.sub-todo')).toHaveCount(1);
});

test('PLAN-17 a shared list has no 考區, result or calendar rows', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-10T10:00:00+08:00'));
  await page.goto('/plan');
  await page.evaluate(() => localStorage.setItem('ga116.subscribed', 'x'));
  await page.goto('/plan#l=ntu0488c-ccu65b03');
  await expect(page.getByText('分享的清單（2 組）')).toBeVisible();
  await expect(page.locator('.site-todo, .res-todo, .sub-todo')).toHaveCount(0);
});

test('PLAN-18 PLAN-19 on a phone the list comes after the sections, and the schedule prints from 帶走這份清單', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout');
  await myList(page, ['ntu0488c', 'ccu65b03'], '2026-12-06T10:00:00');
  const list = await page.locator('.a-list').boundingBox(), main = await page.locator('.a-main').boundingBox();
  expect(list!.y).toBeGreaterThan(main!.y);
  await page.getByRole('button', { name: '帶走這份清單' }).click();
  await expect(page.locator('#take').getByRole('button', { name: '列印考程表' })).toBeVisible();
});

test('TOAST-01 adding from the list says so, links to the list, and undo takes it out again', async ({ page }) => {
  await page.goto('/list?q=嘉義');
  await page.locator('.iadd').first().click();
  const t = page.locator('.toast');
  await expect(t).toContainText('已加入');
  await expect(t).toContainText('清單共 1 組');
  await expect(t.getByRole('link', { name: '看清單' })).toHaveAttribute('href', '/plan');
  await t.getByRole('button', { name: '復原' }).click();
  await expect(page.locator('nav .cnt')).toHaveCount(0);
  await expect(t).not.toHaveClass(/show/);
  // Undo reverses only this group: one added meanwhile (another tab) stays.
  await page.locator('.iadd').first().click();
  await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('ga116.sel')!); localStorage.setItem('ga116.sel', JSON.stringify([...l, 'ntu0488c'])); });
  await page.locator('.toast').getByRole('button', { name: '復原' }).click();
  expect(await page.evaluate(() => localStorage.getItem('ga116.sel'))).toBe('["ntu0488c"]');
});

test('TOAST-02 TOAST-08 removing on my list can be undone, back in its place with its 考區', async ({ page }) => {
  await myList(page, ['ccu65b03', 'ntu0488c', 'nthu6487f'], '2026-12-06T10:00:00');
  await page.evaluate(() => localStorage.setItem('ga116.site', JSON.stringify({ ntu0488c: '台南' })));
  await page.reload();
  await page.getByRole('button', { name: /^將 台大 .*移出清單$/ }).click();
  const t = page.locator('.toast');
  await expect(t).toContainText('已移出台大');
  await expect(t.getByRole('link', { name: '看清單' })).toHaveCount(0);
  await expect(page.locator('.mine li')).toHaveCount(2);
  await t.getByRole('button', { name: '復原' }).click();
  await expect(page.locator('.mine li')).toHaveCount(3);
  await expect(page.locator('.mine li').nth(1)).toContainText('台大');
  await expect(page.locator('.a-list').getByLabel(/^台大 .*筆試考區$/)).toHaveValue('台南');
});

test('TOAST-03 the travel fix can be undone', async ({ page }) => {
  await myList(page, ['ncku08375', 'nthu6487f'], '2026-12-06T10:00:00');
  await page.locator('.todo button', { hasText: '改選台北考區' }).click();
  await expect(page.locator('#travel')).toHaveCount(0);
  await expect(page.locator('.toast')).toContainText('改選台北考區');
  await page.locator('.toast').getByRole('button', { name: '復原' }).click();
  await expect(page.locator('#travel')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('ga116.site'))).toBe('{}');
});

test('TOAST-04 marking a result can be undone, and 備考進度 follows', async ({ page }) => {
  await myList(page, ['nthu6487f'], '2026-12-06T10:00:00');
  await page.locator('#offers').getByLabel(/的結果$/).selectOption({ label: '正取' });
  await expect(page.locator('.toast')).toContainText('報到步驟已加進備考進度');
  const more = page.locator('#progress').getByRole('button', { name: /顯示其餘/ });
  if (await more.isVisible()) await more.click();
  await expect(page.locator('#progress')).toContainText('完成錄取報到');
  await page.locator('.toast').getByRole('button', { name: '復原' }).click();
  await expect(page.locator('#offers').getByLabel(/的結果$/)).toHaveValue('');
  await expect(page.locator('#progress')).not.toContainText('完成錄取報到');
  expect(await page.evaluate(() => localStorage.getItem('ga116.status'))).toBe('{}');
});

test('TOAST-05 a newer toast replaces the older one, goes after 6 seconds, and stays while focused', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-06T10:00:00+08:00') });
  await page.goto('/list?q=嘉義');
  await page.locator('.iadd').nth(0).click();
  await page.locator('.iadd').nth(1).click();
  await expect(page.locator('.toast')).toContainText('清單共 2 組');
  await expect(page.locator('.toast')).toHaveCount(1);
  await page.clock.runFor(6500);
  await expect(page.locator('.toast')).not.toHaveClass(/show/);
  await page.locator('.iadd').nth(0).click();
  await page.locator('.toast').getByRole('button', { name: '復原' }).focus();
  await page.clock.runFor(8000);
  await expect(page.locator('.toast')).toHaveClass(/show/);
});

test('TOAST-06 on a phone the toast sits above the bottom tabs', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout');
  await page.goto('/list?q=嘉義');
  await page.locator('.iadd').first().click();
  const t = await page.locator('.toast').boundingBox(), nav = await page.locator('nav[aria-label="主選單"]').boundingBox();
  expect(t!.y + t!.height).toBeLessThanOrEqual(nav!.y);
});

test('TOAST-07 when the browser will not save, adding says so and offers no undo', async ({ page }) => {
  await page.goto('/list?q=嘉義');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; });
  await page.locator('.iadd').first().click();
  await expect(page.locator('.toast')).toContainText('無法儲存清單');
  await expect(page.locator('.toast').getByRole('button', { name: '復原' })).toHaveCount(0);
});

test('TOAST-09 closing the toast from the keyboard puts focus back on the button, not the top of the page', async ({ page }) => {
  await page.goto('/list?q=嘉義');
  const add = page.locator('.iadd').first();
  // A key press before the island hydrates does nothing.
  await expect(page.locator('astro-island:has(.iadd)')).not.toHaveAttribute('ssr');
  await add.focus();
  await page.keyboard.press('Enter');
  await page.locator('.toast').getByRole('button', { name: '復原' }).focus();
  await page.keyboard.press('Enter');
  await expect(add).toBeFocused();
  // × after adding: the toggle renamed itself to 移出 and is still where focus goes back.
  await page.keyboard.press('Enter');
  await page.locator('.toast').getByRole('button', { name: '關閉提示' }).focus();
  await page.keyboard.press('Enter');
  await expect(add).toBeFocused();

  await myList(page, ['ccu65b03', 'ntu0488c', 'nthu6487f'], '2026-12-06T10:00:00');
  const rm = page.getByRole('button', { name: /^將 台大 .*移出清單$/ });
  await expect(page.locator('astro-island:has(.mine)')).not.toHaveAttribute('ssr');
  await rm.focus();
  await page.keyboard.press('Enter');
  await page.locator('.toast').getByRole('button', { name: '復原' }).focus();
  await page.keyboard.press('Enter');
  await expect(rm).toBeFocused();

  await rm.focus();
  await page.keyboard.press('Enter');
  const y = await page.evaluate(() => scrollY);
  await page.locator('.toast').getByRole('button', { name: '關閉提示' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(y);
});

test('TOAST-10 the same message twice is a new text node, so screen readers say it again', async ({ page }) => {
  await page.goto('/list?q=嘉義');
  await page.locator('.iadd').first().click();
  const t = page.locator('.toast .toast-t');
  await expect(t).toContainText('清單共 1 組');
  await t.evaluate(el => el.setAttribute('data-old', '1'));
  await page.locator('.toast').getByRole('button', { name: '復原' }).click();
  await page.locator('.iadd').first().click();
  await expect(t).toContainText('清單共 1 組');
  await expect(page.locator('.toast .toast-t[data-old]')).toHaveCount(0);
  // Same text again while the first is still on screen (e.g. the same status mark twice).
  await t.evaluate(el => el.setAttribute('data-old', '1'));
  await page.evaluate(() => { const text = document.querySelector('.toast .toast-t')!.textContent!;
    window.dispatchEvent(new CustomEvent('ga116:toast', { detail: { text } })); });
  await expect(t).toContainText('清單共 1 組');
  await expect(page.locator('.toast .toast-t[data-old]')).toHaveCount(0);
});

test('ADD-01 school page cards are shown, each adds its group without leaving, and the name opens the program', async ({ page }) => {
  await page.goto('/s/ntu');
  const cards = page.locator('.scard');
  await expect(cards.first()).toBeVisible();
  await cards.first().getByRole('button', { name: /加入我的清單$/ }).click();
  await expect(page).toHaveURL(/\/s\/ntu$/);
  await expect(page.locator('nav .cnt')).toHaveText('1');
  await cards.first().locator('.pc-link').click();
  await expect(page).toHaveURL(/\/p\//);
});

test('ADD-02 subjects results each have an add button', async ({ page }) => {
  await page.goto('/subjects');
  await page.getByRole('button', { name: '普心＋研究法', exact: true }).click();
  await page.locator('.sj-row').first().getByRole('button', { name: /加入我的清單$/ }).click();
  await expect(page.locator('nav .cnt')).toHaveText('1');
});

test('ADD-03 compare columns add to the list; 移除 only leaves the comparison', async ({ page }) => {
  await page.goto('/compare#l=ntu0488c-ccu65b03');
  await page.getByRole('button', { name: /^將 台大 .*加入我的清單$/ }).click();
  await expect(page.getByRole('button', { name: /^將 台大 .*移出我的清單$/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^從比較移除 台大/ }).click();
  await expect(page.locator('nav .cnt')).toHaveText('1');
});

test('ADD-04 ADD-07 sibling programs on a program page each have their own add button', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  const btns = page.locator('.plist.sib .gadd');
  expect(await btns.count()).toBeGreaterThan(1);
  const names = await btns.evaluateAll(bs => bs.map(b => b.getAttribute('aria-label')));
  expect(new Set(names).size).toBe(names.length);
  for (const n of names) expect(n).toMatch(/^將 台大 .+加入我的清單$/);
  await btns.first().click();
  await expect(page.locator('nav .cnt')).toHaveText('1');
});

test('ADD-05 on a phone the program page keeps an add bar once the top button scrolls away', async ({ page, isMobile }) => {
  await page.goto('/p/ntu0488c');
  const bar = page.locator('.sticky-add');
  if (!isMobile) { await expect(bar).toBeHidden(); return; }
  await expect(bar).toBeHidden();
  await page.evaluate(() => scrollTo(0, 1500));
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: /^加入清單：台大/ }).click();
  await expect(page.locator('nav .cnt')).toHaveText('1');
  await page.evaluate(() => scrollTo(0, 0));
  await expect(bar).toBeHidden();
});

test('ADD-06 the list links to comparing my list once it has two groups', async ({ page }) => {
  await page.goto('/list');
  await page.evaluate(() => localStorage.setItem('ga116.sel', JSON.stringify(['ntu0488c'])));
  await page.reload();
  await expect(page.locator('.cmp-mine')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('ga116.sel', JSON.stringify(['ntu0488c', 'ccu65b03'])));
  await page.reload();
  await expect(page.locator('.cmp-mine')).toHaveAttribute('href', '/compare#l=ntu0488c-ccu65b03');
  await expect(page.locator('.cmp-mine')).toHaveText('比較清單裡的 2 組');
});

test('NAV-01 NAV-02 the four 系所 pages share tabs, and the main nav marks 系所 on each', async ({ page }) => {
  for (const [path, label] of [['/list', '全部系所'], ['/subjects', '依考科'], ['/compare', '比較'], ['/guide', '跨考生']]) {
    await page.goto(path);
    const tabs = page.locator('div.subnav a');
    await expect(tabs).toHaveText(['全部系所', '依考科', '比較', '跨考生']);
    await expect(page.locator('div.subnav a[aria-current="page"]')).toHaveText(label);
    await expect(page.locator('nav[aria-label="主選單"] a[aria-current="page"]')).toContainText('系所');
    const tab = await page.locator('div.subnav').boundingBox(), h1 = await page.locator('h1').boundingBox();
    expect(tab!.y).toBeLessThan(h1!.y);
  }
});

test('NAV-03 careers links each school to its school page', async ({ page }) => {
  await page.goto('/careers');
  await expect(page.locator('#outcomes a[href="/s/ntu"]')).toHaveText('台大');
});

test('NAV-04 NAV-05 home with an empty list has one sample link, and old wording is gone', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('a[href*="sample=1"]')).toHaveCount(1);
  await expect(page.locator('a[href*="sample=1"]')).toHaveText('看範例');
  const old = /瀏覽系所|(?<!有)加入系所|看我的考程|查看備考進度與撞期|查看完整備考進度|前往我的清單|看撞期檢查範例|查看撞期範例|看範例清單/;
  for (const path of ['/', '/plan', '/p/ntu0488c']) {
    await page.goto(path);
    const t = await page.locator('main').innerText();
    expect(t).not.toMatch(old);
    expect(await page.locator('button').allInnerTexts()).not.toContain('＋ 加入我的清單');
  }
});

test('NAV-06 the 系所 tabs never widen a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  for (const path of ['/list', '/subjects', '/compare', '/guide']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
});

test('ENG-08 /subjects and an English-exam program page link to /english', async ({ page }) => {
  await page.goto('/subjects');
  await page.locator('a[href="/english"]').first().click();
  await expect(page).toHaveURL(/\/english/);
  await expect(page.locator('#r-ntu')).toContainText('全系到考生前 50%');
  await page.goto('/p/ntu0488c');
  await expect(page.locator('a[href="/english#r-ntu"]')).toBeVisible();
});

test('ENG-07 past-paper box says the English paper is a common paper and links its types', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  await expect(page.locator('#papers')).toContainText('英文(A)是全校共同考卷');
  await expect(page.locator('#papers a[href="/english#t-ntu"]')).toBeVisible();
});

test('TREND-06 /english links its trend section and draws the 台大英文(A) bars', async ({ page }) => {
  await page.goto('/english');
  await page.locator('.jump a[href="#trend"]').click();
  await expect(page.locator('#trend .wch').filter({ hasText: '台大 英文(A)' }).locator('.wbar')).toHaveCount(3);
  await expect(page.locator('#trend .wbar.est')).toHaveCount(1);
  await expect(page.locator('#trend .trends li')).toHaveCount(6);
});

test('HOME-01 an open ticket window never shows a negative countdown on the home page', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-20T10:00:00+08:00'));
  await page.goto('/');
  await expect(page.locator('.h-next .count .n')).toHaveText(/^\d+$/);
  await expect(page.locator('.hang .badge').filter({ hasText: /-\d/ })).toHaveCount(0);
});

test('HOME-02 open ticket windows fold into one 進行中 row above the dated items', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-20T10:00:00+08:00'));
  await page.goto('/');
  const sec = page.locator('section.tile').filter({ has: page.getByRole('heading', { name: '接下來' }) });
  const now = sec.locator('.hang.now-row');
  await expect(now).toHaveCount(1);
  await expect(now.locator('.t')).toContainText('列印准考證');
  await expect(now.locator('a[href="/s/ntu"]')).toHaveCount(1);
  await expect(sec.locator('.hang:not(.now-row)')).toHaveCount(5);
  await expect(sec.locator('.hang:not(.now-row) .badge').filter({ hasText: '進行中' })).toHaveCount(0);
});

test('HOME-04 HOME-05 HOME-06 in March the home page talks about results, not exams', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-20T10:00:00+08:00'));
  await page.goto('/');
  const pitch = page.locator('.h-pitch');
  await expect(pitch).toContainText('還有 1 組沒考');
  await expect(pitch).toContainText('3/27');
  await expect(pitch).not.toContainText('列印准考證');
  await expect(page.locator('.stats')).toContainText('組已放榜');
  await expect(page.locator('.stats')).not.toContainText('組筆試未考');
  await expect(page.locator('.checks')).toContainText('成績複查');
  await expect(page.locator('.checks')).not.toContainText('推薦信截止');
});

test('HOME-06 HOME-07 after registration the checks tile shows exam tools and stale estimates read 仍未公告', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-21T10:00:00+08:00'));
  await page.goto('/');
  const checks = page.locator('.checks');
  await expect(checks).toContainText('應試卡');
  await expect(checks).not.toContainText('推薦信截止');
  await expect(checks).not.toContainText('報考花費');
  // Schools leave this list once they publish, so check only that no December estimate is left in late January.
  await expect(page.locator('.unp')).not.toContainText('預計 12 月下旬');
});
