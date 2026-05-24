import type { HandlerEvent, HandlerResponse } from '@netlify/functions';

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, X-Session-Token',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
};

export function json(statusCode: number, body: unknown): HandlerResponse {
  return { statusCode, headers: { ...CORS, 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

export function parseBody<T>(event: HandlerEvent): T {
  try { return JSON.parse(event.body || '{}') as T; } catch { return {} as T; }
}

export function apiPath(event: HandlerEvent): string {
  const raw = event.rawUrl || event.path || '';
  const pathname = raw.startsWith('http') ? new URL(raw).pathname : raw;
  return pathname.replace(/^\/\.netlify\/functions\/api/, '').replace(/^\/api/, '') || '/';
}

export function routeMatch(path: string, pattern: string): Record<string, string> | null {
  const a = path.split('/').filter(Boolean);
  const b = pattern.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < b.length; i++) {
    if (b[i].startsWith(':')) params[b[i].slice(1)] = a[i];
    else if (b[i] !== a[i]) return null;
  }
  return params;
}
