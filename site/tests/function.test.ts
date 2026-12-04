import { describe, expect, it } from 'vitest';
import { onRequestGet, onRequestHead } from '../functions/ics';
import { loadData } from '../src/lib/load';

const { P, D, T, verified } = loadData();
const json = JSON.stringify({ P, D, T, verified });
const env = { ASSETS: { fetch: async () => new Response(json) } };
const call = (q: string) => (onRequestGet as any)({ request: new Request(`https://x.pages.dev/ics${q}`), env });

describe('functions/ics', () => {
  it('returns a calendar for valid keys', async () => {
    const r: Response = await call(`?l=${P[0].k}-${P[1].k}`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/calendar');
    expect(r.headers.get('content-disposition')).toMatch(/^inline/);
    expect(await r.text()).toContain('BEGIN:VEVENT');
  });
  it('offers a download when asked', async () => {
    const r: Response = await call(`?l=${P[0].k}&download=1`);
    expect(r.headers.get('content-disposition')).toMatch(/^attachment/);
  });
  it('answers HEAD with headers and no body', async () => {
    const r: Response = await (onRequestHead as any)({ request: new Request(`https://x.pages.dev/ics?l=${P[0].k}`, { method: 'HEAD' }), env });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/calendar');
    expect(await r.text()).toBe('');
  });
  it('rejects missing or malformed lists', async () => {
    expect((await call('')).status).toBe(400);
    expect((await call('?l=<script>')).status).toBe(400);
  });
});
