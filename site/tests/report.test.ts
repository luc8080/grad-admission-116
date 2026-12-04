import { afterEach, describe, expect, it, vi } from 'vitest';
import { issueBody, issueTitle, safeText, validateReport } from '../src/lib/report';
import { onRequest } from '../functions/api/report';

const good = { program: '台大 心理學系碩士班', wrong: '筆試日期應為 1/30，網站寫 1/31。', source: 'https://www.aca.ntu.edu.tw/a.pdf' };

describe('validateReport', () => {
  it('accepts a complete report', () => expect(validateReport(good).ok).toBe(true));
  it('requires each field', () => {
    expect(validateReport({ ...good, program: ' ' })).toMatchObject({ ok: false, field: 'program' });
    expect(validateReport({ ...good, wrong: '太短' })).toMatchObject({ ok: false, field: 'wrong' });
    expect(validateReport({ ...good, wrong: 'x'.repeat(2001) })).toMatchObject({ ok: false, field: 'wrong' });
  });
  it('only accepts official https sources', () => {
    for (const s of ['http://www.ntu.edu.tw/', 'https://ntu.edu.tw.evil.com/', 'https://www.ptt.cc/bbs/', 'javascript:alert(1)', 'https://a.edu.tw/x y'])
      expect(validateReport({ ...good, source: s }), s).toMatchObject({ ok: false, field: 'source' });
    expect(validateReport({ ...good, source: 'https://www.moex.gov.tw/x' }).ok).toBe(true);
  });
  it('rejects the honeypot', () => expect(validateReport({ ...good, website: 'spam' })).toMatchObject({ ok: false, field: 'spam' }));
});

describe('issue text', () => {
  it('neutralises mentions, html, images and headings', () => {
    const t = safeText('@octocat <img src=x> ![a](b)\n# big');
    expect(t).not.toContain('@'); expect(t).not.toContain('<img'); expect(t).not.toContain('![a'); expect(t).toContain('\\# big');
  });
  it('builds title and body', () => {
    expect(issueTitle(good)).toBe('[更正] 台大 心理學系碩士班');
    const b = issueBody({ ...good, source: 'https://a.edu.tw/<x>' });
    expect(b).toContain('### 哪裡有誤'); expect(b).toContain('<https://a.edu.tw/%3Cx%3E>');
  });
});

describe('functions/api/report', () => {
  const env = { TURNSTILE_SECRET: 's', GH_ISSUE_TOKEN: 't' };
  const req = (body: object, init: RequestInit = {}) => new Request('https://x.pages.dev/api/report', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://x.pages.dev' }, body: JSON.stringify(body), ...init });
  const call = (request: Request, e: object = env) => (onRequest as any)({ request, env: e });
  const mockFetch = (ts: boolean, gh: number) => vi.stubGlobal('fetch', vi.fn(async (u: string, init: RequestInit) => {
    if (String(u).includes('turnstile')) return new Response(JSON.stringify({ success: ts }));
    const sent = JSON.parse(String(init.body));
    expect(sent.labels).toEqual(['correction', 'from-site']);
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer t');
    return new Response(JSON.stringify({ number: 42, html_url: 'https://github.com/x/y/issues/42' }), { status: gh });
  }));
  afterEach(() => vi.unstubAllGlobals());

  it('opens an issue', async () => {
    mockFetch(true, 201);
    const r: Response = await call(req({ ...good, token: 'tok' }));
    expect(r.status).toBe(201);
    expect(await r.json()).toMatchObject({ ok: true, number: 42 });
  });
  it('rejects a failed captcha', async () => { mockFetch(false, 201); expect((await call(req({ ...good, token: 'x' }))).status).toBe(403); });
  it('reports GitHub failures', async () => { mockFetch(true, 500); expect((await call(req({ ...good, token: 'x' }))).status).toBe(502); });
  it('validates input before calling out', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    expect((await call(req({ ...good, source: 'https://evil.com' }))).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it('refuses other origins, other methods and missing config', async () => {
    expect((await call(req(good, { headers: { origin: 'https://evil.com' } } as RequestInit))).status).toBe(403);
    expect((await call(new Request('https://x.pages.dev/api/report'))).status).toBe(405);
    expect((await call(req(good), {})).status).toBe(503);
  });
});
