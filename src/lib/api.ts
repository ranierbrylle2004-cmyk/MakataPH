export const API_BASE = '/api';

export function apiHeaders(sessionToken?: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (sessionToken) headers['X-Session-Token'] = sessionToken;
  return headers;
}
