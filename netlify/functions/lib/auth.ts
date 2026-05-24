import type { HandlerEvent } from '@netlify/functions';
import { getSql, uid } from './db';

const SESSION_DAYS = 30;

export async function hashPassword(password: string): Promise<string> {
  const encoded = new TextEncoder().encode(password);
  const hash = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  examType: string;
  createdAt?: string;
};

function sessionToken(event: HandlerEvent): string | null {
  return event.headers['x-session-token'] || event.headers['X-Session-Token'] || null;
}

export async function getAuthUser(event: HandlerEvent): Promise<AuthUser | null> {
  const token = sessionToken(event);
  if (!token) return null;

  const sql = getSql();
  const sessions = await sql`
    SELECT s.user_id, s.expires_at, u.id, u.name, u.email, u.exam_type, u.created_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ${token}
    LIMIT 1
  `;

  if (!sessions.length) return null;
  const row = sessions[0] as {
    user_id: string;
    expires_at: Date;
    id: string;
    name: string;
    email: string;
    exam_type: string;
    created_at: Date;
  };

  if (new Date(row.expires_at).getTime() < Date.now()) {
    await sql`DELETE FROM sessions WHERE token = ${token}`;
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    examType: row.exam_type,
    createdAt: row.created_at?.toISOString?.() ?? String(row.created_at),
  };
}

export async function createSession(userId: string): Promise<string> {
  const sql = getSql();
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await sql`
    INSERT INTO sessions (token, user_id, expires_at)
    VALUES (${token}, ${userId}, ${expiresAt.toISOString()})
  `;
  return token;
}

export async function deleteSession(event: HandlerEvent): Promise<void> {
  const token = sessionToken(event);
  if (!token) return;
  const sql = getSql();
  await sql`DELETE FROM sessions WHERE token = ${token}`;
}

export async function seedDefaultSubjects(userId: string) {
  const sql = getSql();
  const defaults = [
    { name: 'Mathematics', color: '#3b82f6' },
    { name: 'English', color: '#10b981' },
    { name: 'Professional Subjects', color: '#f59e0b' },
    { name: 'General Engineering', color: '#8b5cf6' },
  ];
  for (const s of defaults) {
    await sql`
      INSERT INTO subjects (id, user_id, name, color, progress)
      VALUES (${uid()}, ${userId}, ${s.name}, ${s.color}, 0)
    `;
  }
}

export async function initUserProgress(userId: string) {
  const sql = getSql();
  await sql`
    INSERT INTO user_progress (user_id)
    VALUES (${userId})
    ON CONFLICT (user_id) DO NOTHING
  `;
}

export { uid };
