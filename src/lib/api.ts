/** Netlify API base — all auth, data, and AI routes. */

export const API_BASE = '/api';

export function apiHeaders(sessionToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (sessionToken) {
    headers['X-Session-Token'] = sessionToken;
  }
  return headers;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { token?: string } = {},
): Promise<{ ok: boolean; status: number; data: T }> {
  const { token, headers: extraHeaders, ...init } = options;
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...apiHeaders(token),
      ...(extraHeaders as Record<string, string>),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}
