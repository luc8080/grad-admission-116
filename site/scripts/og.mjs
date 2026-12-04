// Screenshot dist/og/*.html (1200×630) to PNG, serving dist/ through Playwright routing, then delete the HTML.
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const DIST = resolve('dist');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const pages = readdirSync(join(DIST, 'og')).filter(f => f.endsWith('.html'));
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' });
await page.route('http://og.local/**', route => {
  const p = join(DIST, decodeURIComponent(new URL(route.request().url()).pathname));
  if (!p.startsWith(DIST) || !existsSync(p)) return route.fulfill({ status: 404 });
  route.fulfill({ body: readFileSync(p), contentType: MIME[extname(p)] || 'application/octet-stream' });
});
for (const f of pages) {
  await page.goto(`http://og.local/og/${f}`);
  await page.evaluate(() => document.fonts.ready);
  writeFileSync(join(DIST, 'og', f.replace(/\.html$/, '.png')), await page.screenshot({ type: 'png' }));
  rmSync(join(DIST, 'og', f));
}
await browser.close();
console.log(`og: ${pages.length} images`);
