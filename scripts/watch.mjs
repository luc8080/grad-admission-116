#!/usr/bin/env node
// Weekly watch: (1) schools whose 116 brochure is not out yet, (2) new correction notices on the 27 schools' admission pages,
// (3) official links used by the site that no longer open. Prints a Markdown report; with --write, saves what it saw
// to data/watch_state.json so the next run reports only what is new.
// No dependencies; Node 20+. TLS is always verified: a certificate error is reported, never bypassed.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = resolve(ROOT, 'data');
const STATE = resolve(DATA, 'watch_state.json');
const WRITE = process.argv.includes('--write');

/** Admission pages of schools with psychology master's programmes whose 116 brochure has not been published. */
const PENDING = [
  ['文化', 'https://futurestudent.pccu.edu.tw/p/404-1312-137687.php?Lang=zh-tw'],
  ['中山醫', 'https://recruit.csmu.edu.tw/p/412-1019-133.php?Lang=zh-tw'],
  ['亞洲', 'https://rd.asia.edu.tw/p/412-1002-90.php?Lang=zh-tw'],
  ['東吳', 'https://entrance.exam.scu.edu.tw/zh-hant/news/%E7%A2%A9%E5%8D%9A%E5%A3%AB%E5%AD%B8%E4%BD%8D%E6%8B%9B%E7%94%9F/%E7%A2%A9%E5%A3%AB%E7%8F%AD%E8%80%83%E8%A9%A6'],
  ['玄奘', 'https://www.hcu.edu.tw/newstu/newstu/zh-tw/36C7B24D358B47DDA3E46039259AB249/shuo-shi-ban-kao-shi'],
];

function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.some(Boolean));
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const csv = f => existsSync(resolve(DATA, f)) ? parseCsv(readFileSync(resolve(DATA, f), 'utf8')) : [];

/** Visible text lines of an HTML page (good enough for announcement titles). */
const textOf = html => html
  .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<\/(p|div|li|tr|h\d|a|td|br)>|<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#\d+;/g, ' ')
  .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(l => l.length >= 4 && l.length <= 200);

async function get(url, { method = 'GET', ms = 20000 } = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { method, redirect: 'follow', signal: ctl.signal, headers: { 'user-agent': 'grad-admission-116-linkcheck', accept: 'text/html,*/*' } });
    const type = r.headers.get('content-type') || '';
    if (method !== 'GET' || !/html|text/.test(type)) return { status: r.status, body: '' };
    // Some school sites (e.g. 高醫) still serve Big5: decode with the declared charset, from the header or the page's <meta>.
    const buf = new Uint8Array(await r.arrayBuffer());
    const head = new TextDecoder('latin1').decode(buf.slice(0, 2048));
    const cs = (/charset=["']?([\w-]+)/i.exec(type) || /<meta[^>]+charset=["']?([\w-]+)/i.exec(head) || [])[1] || 'utf-8';
    let body; try { body = new TextDecoder(cs).decode(buf); } catch { body = new TextDecoder('utf-8').decode(buf); }
    return { status: r.status, body };
  } catch (e) {
    const c = e.cause?.code || e.name;
    return { status: 0, error: /CERT|SSL|TLS|SELF_SIGNED|UNABLE_TO/.test(String(c)) ? `TLS 憑證錯誤（${c}）` : e.name === 'AbortError' ? '逾時' : `連線失敗（${c}）` };
  } finally { clearTimeout(t); }
}
async function pool(items, n, fn) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } })); return out; }

const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : { pending: {}, notices: {}, links: {} };
const next = { checked: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' }).format(new Date()), pending: {}, notices: {}, links: {} };
const report = [`# 每週檢查 ${next.checked}`, ''];

// 1. Pending brochures: a line mentioning 116 together with 簡章／碩士班 that was not there last time.
const BROCHURE = /116.{0,30}(碩士班|研究所).{0,30}(簡章|考試)|116.{0,10}學年度.{0,30}簡章/;
const pend = await pool(PENDING, 3, async ([s, url]) => ({ s, url, ...(await get(url)) }));
const newPend = [];
for (const p of pend) {
  const hits = p.body ? [...new Set(textOf(p.body).filter(l => BROCHURE.test(l)))] : [];
  next.pending[p.s] = hits;
  const fresh = hits.filter(h => !(state.pending[p.s] || []).includes(h));
  if (!p.body) newPend.push(`- **${p.s}**：頁面無法讀取（${p.error || p.status}）　${p.url}`);
  else if (fresh.length) newPend.push(`- **${p.s}**：${fresh.slice(0, 3).map(h => `「${h}」`).join('、')}　${p.url}`);
}
report.push('## 尚未公告簡章的學校', newPend.length ? newPend.join('\n') : '沒有新的 116 簡章相關公告。', '');

// 2. Correction notices on the 27 schools' admission pages.
const NOTICE = /(更正|修正|勘誤|異動|延長|延期|順延|調整).{0,40}|.{0,40}(更正|修正|勘誤|異動|延長|延期|順延|調整)/;
const links = csv('school_links.csv').filter(r => r.status === 'ok');
const pages = await pool(links, 4, async r => ({ code: r.code, url: r.url, ...(await get(r.url)) }));
const newNotice = [];
for (const p of pages) {
  if (!p.body) continue;
  const lines = [...new Set(textOf(p.body).filter(l => NOTICE.test(l) && /116|碩士|招生|簡章|考試/.test(l)))];
  next.notices[p.code] = lines;
  if (!state.notices[p.code]) continue; // first run: record only
  const fresh = lines.filter(l => !state.notices[p.code].includes(l));
  if (fresh.length) newNotice.push(`- **${p.code}**：${fresh.slice(0, 3).map(h => `「${h}」`).join('、')}　${p.url}`);
}
report.push('## 招生頁新出現的更正／異動公告', !Object.keys(state.notices).length ? '第一次執行，已記錄目前的公告，下次起只列新增的。' : newNotice.length ? newNotice.join('\n') : '沒有新的更正或異動公告。', '');

// 3. Official links the site shows.
const urls = new Map();
const add = (u, where) => { if (/^https:\/\//.test(u || '')) urls.set(u, urls.get(u) || where); };
for (const r of links) add(r.url, `簡章頁 ${r.code}`);
for (const r of csv('past_papers.csv')) if (r.status === 'ok' || r.status === 'not_public') add(r.url, `考古題 ${r.code}`);
for (const f of ['careers/outcome_links_A.csv', 'careers/outcome_links_B.csv']) for (const r of csv(f)) if (r.status === 'ok') add(r.url, `畢業流向 ${r.code}`);
for (const r of csv('admission_stats.csv')) add(r.source_url, `報名統計 ${r.code}`);
const checked = await pool([...urls.keys()], 6, async u => {
  const known = pages.find(p => p.url === u);
  let r = known || await get(u, { method: 'HEAD' });
  if (!known && (r.status === 405 || r.status === 403)) r = await get(u);
  // Some school servers are slow rather than down: give a timeout one more, longer try.
  if (r.error === '逾時' || /TIMEOUT/.test(r.error || '')) r = await get(u, { ms: 60000 });
  return { u, ...r };
});
// A missing intermediate certificate: Node does not fetch it, browsers usually do. Listed apart so it is not read as a dead link.
const chain = checked.filter(c => /UNABLE_TO_VERIFY_LEAF_SIGNATURE|UNABLE_TO_GET_ISSUER_CERT/.test(c.error || ''));
const bad = checked.filter(c => !(c.status >= 200 && c.status < 400) && !chain.includes(c));
for (const c of checked) next.links[c.u] = c.status || c.error;
report.push(`## 失效或無法開啟的連結（共檢查 ${checked.length} 個）`,
  bad.length ? bad.map(c => `- ${urls.get(c.u)}：${c.error || `HTTP ${c.status}`}${state.links[c.u] && state.links[c.u] === (c.status || c.error) ? '（上次也是）' : ''}　${c.u}`).join('\n') : '全部可以正常開啟。', '');

if (chain.length) report.push('## 憑證鏈不完整（瀏覽器通常仍可開啟，僅供參考）', chain.map(c => `- ${urls.get(c.u)}　${c.u}`).join('\n'), '');
const found = newPend.length + newNotice.length + bad.length;
report.push('---', found ? `共 ${found} 項需要確認。` : '本週沒有需要處理的項目。');
console.log(report.join('\n'));
if (WRITE) writeFileSync(STATE, JSON.stringify(next, null, 1) + '\n');
process.exitCode = 0;
