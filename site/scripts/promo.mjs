// Social cards: `node scripts/promo.mjs --render` screenshots dist/promo/*.html (1080×1350) to ../docs/promo/img.
// Without --render it only removes dist/promo, so the cards are never deployed (run as part of `npm run build`).
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const DIST = resolve('dist'), DIR = join(DIST, 'promo'), OUT = resolve('../docs/promo/img');
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
if (process.argv.includes('--render') && existsSync(DIR)) {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, colorScheme: 'light' });
  await page.route('http://promo.local/**', route => {
    const p = join(DIST, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!p.startsWith(DIST) || !existsSync(p)) return route.fulfill({ status: 404 });
    route.fulfill({ body: readFileSync(p), contentType: MIME[extname(p)] || 'application/octet-stream' });
  });
  const files = readdirSync(DIR).filter(f => f.endsWith('.html')).sort();
  for (const f of files) {
    await page.goto(`http://promo.local/promo/${f}`);
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(join(OUT, `card-${f.replace(/\.html$/, '')}.png`), await page.screenshot({ type: 'png' }));
  }
  await browser.close();
  console.log(`promo: ${files.length} cards → docs/promo/img`);
}
rmSync(DIR, { recursive: true, force: true });
