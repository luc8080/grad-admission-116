import { expect, test } from '@playwright/test';

test('home shows a countdown and the season strip', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.count .n')).toHaveText(/^\d+$/);
  await expect(page.locator('.strip .day')).toHaveCount(181);
  const box = (await page.locator('.strip').boundingBox())!;
  await page.mouse.click(box.x + box.width * 86.5 / 181, box.y + box.height / 2);
  await expect(page.locator('.dayinfo')).toContainText('1/26');
  await page.locator('.strip').press('ArrowRight');
  await expect(page.locator('.dayinfo')).toContainText('1/27');
});

test('list filters by field and keeps the filter in the URL', async ({ page, isMobile }) => {
  await page.goto('/list');
  const items = page.locator('.item');
  await expect(items).toHaveCount(62);
  if (isMobile) await page.getByRole('button', { name: '篩選' }).click();
  await page.getByRole('button', { name: '臨床', exact: true }).click();
  await expect(page).toHaveURL(/f=%E8%87%A8%E5%BA%8A/);
  expect(await items.count()).toBeLessThan(62);
  for (const t of await items.locator('.tag').allTextContents()) expect(t).toBe('臨床');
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
  await page.getByRole('link', { name: '查看撞期範例' }).click();
  await expect(page.getByRole('heading', { name: '撞期範例' })).toBeVisible();
  await expect(page.locator('.csum div').first()).toContainText('2');
  await expect(page.locator('nav .cnt')).toHaveCount(0);
});

test('a shared list can be adopted', async ({ page }) => {
  await page.goto('/plan?l=ntu0488c-ntunhs5cf99');
  await expect(page.getByText('分享的清單（2 組）')).toBeVisible();
  await expect(page.locator('.clash')).toHaveCount(1);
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
  await page.getByRole('button', { name: /加入我的清單|已加入清單/ }).click();
});

test('no horizontal scroll on any main page', async ({ page }) => {
  for (const path of ['/', '/list', '/plan', '/careers', '/p/ntu0488c', '/s/ntu']) {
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
  await expect(page.getByText('僅儲存在使用者瀏覽器')).toBeVisible();
});

test('progress checklist ticks persist and update the count', async ({ page }) => {
  await page.goto('/plan?l=ntu0488c-ntunhs5cf99');
  await page.getByRole('button', { name: '採用這份清單' }).click();
  const prog = page.locator('.csum .prog b');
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
