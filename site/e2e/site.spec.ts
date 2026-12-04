import { expect, test } from '@playwright/test';

test('home shows a countdown and the season strip', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.count .n')).toHaveText(/^\d+$/);
  await expect(page.locator('.strip .day')).toHaveCount(181);
  await page.locator('.strip .day').nth(86).click();
  await expect(page.locator('.dayinfo')).toContainText('1/26');
});

test('list filters by field and keeps the filter in the URL', async ({ page, isMobile }) => {
  await page.goto('/list');
  const items = isMobile ? page.locator('.card') : page.locator('.grow');
  await expect(items).toHaveCount(62);
  await page.getByRole('button', { name: '臨床', exact: true }).click();
  await expect(page).toHaveURL(/f=%E8%87%A8%E5%BA%8A/);
  expect(await items.count()).toBeLessThan(62);
  for (const t of await items.locator('.tag').allTextContents()) expect(t).toBe('臨床');
});

test('adding to my list updates the count and the clash check', async ({ page }) => {
  await page.goto('/plan');
  await expect(page.getByRole('heading', { name: /2 處撞期/ })).toBeVisible();
  await page.goto('/list?q=嘉義');
  const before = Number(await page.locator('nav .cnt').textContent());
  await page.locator('.gadd, .add').first().click();
  await expect(page.locator('nav .cnt')).toHaveText(String(before + 1));
  await page.goto('/plan');
  await expect(page.locator('.mine li')).toHaveCount(before + 1);
});

test('a shared list can be adopted', async ({ page }) => {
  await page.goto('/plan?l=ntu0488c-ntunhs5cf99');
  await expect(page.getByText('這是別人分享給你的清單（2 組）')).toBeVisible();
  await expect(page.getByRole('heading', { name: /1 處撞期/ })).toBeVisible();
  await page.getByRole('button', { name: '改用這份清單' }).click();
  await expect(page.locator('nav .cnt')).toHaveText('2');
  await expect(page).toHaveURL(/\/plan$/);
});

test('program pages are indexable with dates and structured data', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  await expect(page).toHaveTitle(/台大 心理學系碩士班臨床心理學組/);
  await expect(page.locator('.route')).toContainText('1/30');
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent() || '{}');
  expect(ld['@graph'][0].startDate).toBe('2027-01-30');
  await page.getByRole('button', { name: /加入我的清單|已在我的清單/ }).click();
});

test('no horizontal scroll on any main page', async ({ page }) => {
  for (const path of ['/', '/list', '/plan', '/p/ntu0488c', '/s/ntu']) {
    await page.goto(path);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, path).toBeLessThanOrEqual(0);
  }
});

test('program page shows the route, scoring and share image', async ({ page }) => {
  await page.goto('/p/ntu0488c');
  await expect(page.locator('.phero .route .st')).toHaveCount(5);
  await expect(page.locator('.phero .route .is-next')).toHaveCount(1);
  await expect(page.locator('.wbar')).toContainText('90%');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og\/ntu0488c\.png$/);
});

test('about page explains sources and corrections', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('heading', { name: '更正紀錄' })).toBeVisible();
  await page.getByText('「我的清單」存在哪裡').click();
  await expect(page.getByText('只存在你這個瀏覽器')).toBeVisible();
});
