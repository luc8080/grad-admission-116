// Cloudflare Pages Function: POST /api/report → verifies Turnstile, opens a GitHub issue labelled `correction`.
// Nothing about the visitor (IP, user agent) is stored, logged or forwarded to GitHub.
import { issueBody, issueTitle, validateReport } from '../../src/lib/report';

interface Env { TURNSTILE_SECRET?: string; GH_ISSUE_TOKEN?: string; GH_REPO?: string }

const json = (status: number, body: object) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const post: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.TURNSTILE_SECRET || !env.GH_ISSUE_TOKEN) return json(503, { ok: false, error: 'not_configured' });
  // Same-origin form posts only.
  const origin = request.headers.get('origin');
  const sameHost = (o: string) => { try { return new URL(o).host === new URL(request.url).host; } catch { return false; } };
  if (origin && !sameHost(origin)) return json(403, { ok: false, error: 'origin' });
  let input: Record<string, string>;
  try { input = await request.json(); } catch { return json(400, { ok: false, error: 'bad_json' }); }
  const v = validateReport(input);
  if (!v.ok) return json(400, { ok: false, error: v.field, message: v.error });

  const form = new FormData();
  form.append('secret', env.TURNSTILE_SECRET);
  form.append('response', String(input.token || ''));
  const ts = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })
    .then(r => r.json() as Promise<{ success?: boolean }>).catch(() => ({ success: false }));
  if (!ts.success) return json(403, { ok: false, error: 'turnstile', message: '驗證失敗，請重新整理頁面後再試一次' });

  const repo = env.GH_REPO || 'luc8080/grad-admission-116';
  const gh = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.GH_ISSUE_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'grad-admission-116-report',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ title: issueTitle(v.value), body: issueBody(v.value), labels: ['correction', 'from-site'] }),
  }).catch(() => null);
  if (!gh || !gh.ok) return json(502, { ok: false, error: 'github', message: '暫時無法送出，請稍後再試' });
  const issue = await gh.json() as { number: number; html_url: string };
  return json(201, { ok: true, number: issue.number, url: issue.html_url });
};

export const onRequest: PagesFunction<Env> = async ctx => ctx.request.method === 'POST' ? post(ctx) : json(405, { ok: false, error: 'method' });
