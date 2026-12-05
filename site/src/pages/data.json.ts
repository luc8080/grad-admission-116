import type { APIRoute } from 'astro';
import { loadData } from '../lib/load';

// Consumed by functions/ics.ts (subscription calendars) and available to anyone reusing the data.
export const GET: APIRoute = () => {
  const { P, D, M, T, L, C, W, TW, verified } = loadData();
  return new Response(JSON.stringify({ P, D, M, T, L, C, W, TW, verified }), { headers: { 'content-type': 'application/json; charset=utf-8' } });
};
