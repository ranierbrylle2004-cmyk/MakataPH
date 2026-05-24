import type { HandlerEvent } from '@netlify/functions';
import { getSql, uid } from './db';

export async function hashPassword(password: string): Promise<string> {
  const encoded = new TextEncoder().encode(password);
  const hash = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function tokenFrom(event: HandlerEvent) {
  return event.headers['x-session-token'] || event.headers['X-Session-Token'] || null;
}

export async function getAuthUser(event: HandlerEvent) {
  const token = tokenFrom(event);
  if (!token) return null;
  const sql = getSql();
  const rows = await sql`
    SELECT u.id, u.name, u.email, u.exam_type, s.expires_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ${token} LIMIT 1
  `;
  if (!rows.length) return null;
  const r = rows[0] as { id: string; name: string; email: string; exam_type: string; expires_at: Date };
  if (new Date(r.expires_at).getTime() < Date.now()) {
    await sql`DELETE FROM sessions WHERE token = ${token}`;
    return null;
  }
  return { id: r.id, name: r.name, email: r.email, examType: r.exam_type };
}

export async function createSession(userId: string) {
  const sql = getSql();
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((b) => b.toString(16).padStart(2, '0')).join('');
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await sql`INSERT INTO sessions (token, user_id, expires_at) VALUES (${token}, ${userId}, ${expiresAt})`;
  return token;
}

export async function deleteSession(event: HandlerEvent) {
  const token = tokenFrom(event);
  if (!token) return;
  await getSql()`DELETE FROM sessions WHERE token = ${token}`;
}

export async function seedDefaultSubjects(userId: string) {
  const sql = getSql();
  for (const s of [
    { name: 'Mathematics', color: '#3b82f6' },
    { name: 'English', color: '#10b981' },
    { name: 'Professional Subjects', color: '#f59e0b' },
    { name: 'General Engineering', color: '#8b5cf6' },
  ]) {
    await sql`INSERT INTO subjects (id, user_id, name, color) VALUES (${uid()}, ${userId}, ${s.name}, ${s.color})`;
  }
}

export { uid };
