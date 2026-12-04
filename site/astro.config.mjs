import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

// SITE_URL is the public origin once deployed (e.g. https://grad-admission-116.pages.dev).
export default defineConfig({
  site: process.env.SITE_URL || 'https://grad-admission-116.pages.dev',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [preact(), sitemap({ filter: page => !/\/(plan|404|report)$|\/(og|promo)\//.test(page) })],
});
