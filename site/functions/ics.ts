// Cloudflare Pages Function: GET /ics?l=<key>-<key>-...[&download=1] → personal calendar (subscribe or download).
// Keys are the stable program keys from /data.json. Nothing about the visitor is stored or logged.
import { buildIcs } from '../src/lib/ics';

interface Env { ASSETS: Fetcher }

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  return handle(request, env);
};
// Some calendar apps probe a subscription URL with HEAD before fetching it.
export const onRequestHead: PagesFunction<Env> = async ({ request, env }) => {
  const res = await handle(request, env);
  return new Response(null, { status: res.status, headers: res.headers });
};

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const keys = (url.searchParams.get('l') || '').split('-').filter(k => /^[a-z]+[0-9a-f]{5}$/.test(k)).slice(0, 80);
  if (!keys.length) return new Response('missing or invalid list (?l=)', { status: 400 });
  const res = await env.ASSETS.fetch(new URL('/data.json', url.origin));
  if (!res.ok) return new Response('data unavailable', { status: 503 });
  const body = buildIcs(await res.json(), keys);
  const download = url.searchParams.get('download') === '1';
  return new Response(body, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `${download ? 'attachment' : 'inline'}; filename="grad-admission-116.ics"`,
      'cache-control': 'public, max-age=3600',
    },
  });
}
