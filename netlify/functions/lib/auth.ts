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
  const subjects = [
    { name: 'Mathematics', color: '#3b82f6' },
    { name: 'English', color: '#10b981' },
    { name: 'Professional Subjects', color: '#f59e0b' },
    { name: 'General Engineering', color: '#8b5cf6' },
  ];
  
  for (const s of subjects) {
    const subjectId = uid();
    await sql`INSERT INTO subjects (id, user_id, name, color) VALUES (${subjectId}, ${userId}, ${s.name}, ${s.color})`;
    await seedDefaultQuestions(userId, subjectId, s.name);
  }
}

export async function seedDefaultQuestions(userId: string, subjectId: string, subjectName: string) {
  const sql = getSql();
  
  const questionsBySubject: Record<string, Array<{ text: string; options: string[]; correct: number; explanation: string }>> = {
    Mathematics: [
      { text: 'What is 15% of 200?', options: ['25', '30', '35', '40'], correct: 1, explanation: '15% × 200 = 0.15 × 200 = 30' },
      { text: 'Solve: 2x + 5 = 13', options: ['x = 4', 'x = 8', 'x = 9', 'x = 3'], correct: 0, explanation: '2x = 8, so x = 4' },
      { text: 'What is the area of a circle with radius 5?', options: ['78.5', '80', '75', '70'], correct: 0, explanation: 'A = πr² = π × 25 ≈ 78.5' },
    ],
    English: [
      { text: 'Which is a noun?', options: ['Run', 'Beautiful', 'Table', 'Quickly'], correct: 2, explanation: 'A noun is a person, place, or thing. "Table" is an object.' },
      { text: 'Identify the verb: She walks daily.', options: ['She', 'Walks', 'Daily', 'Sentence'], correct: 1, explanation: '"Walks" is the action verb.' },
      { text: 'What is the opposite of "bright"?', options: ['Light', 'Dark', 'Shiny', 'Clear'], correct: 1, explanation: '"Dark" is the opposite of "bright".' },
    ],
    'Professional Subjects': [
      { text: 'What does PLC stand for in engineering?', options: ['Programmable Logic Controller', 'Power Line Control', 'Public Legal Code', 'Program Load Controller'], correct: 0, explanation: 'PLC stands for Programmable Logic Controller, used in automation.' },
      { text: 'What is SI unit of force?', options: ['Dyne', 'Newton', 'Pascal', 'Joule'], correct: 1, explanation: 'The SI unit of force is Newton (N).' },
    ],
    'General Engineering': [
      { text: 'What is Ohm\'s Law?', options: ['V = I/R', 'V = I × R', 'V = R/I', 'V = I + R'], correct: 1, explanation: 'Ohm\'s Law states V = I × R (Voltage = Current × Resistance).' },
      { text: 'Mechanical advantage of a simple machine is:', options: ['Force in / Force out', 'Force out / Force in', 'Distance in / Distance out', 'Mass × Velocity'], correct: 1, explanation: 'Mechanical advantage = Output force / Input force' },
    ],
  };

  const questions = questionsBySubject[subjectName] || [];
  for (const q of questions) {
    await sql`
      INSERT INTO questions (id, user_id, subject_id, data)
      VALUES (${uid()}, ${userId}, ${subjectId}, ${JSON.stringify({
        text: q.text,
        options: q.options,
        correct: q.correct,
        explanation: q.explanation,
      })})
    `;
  }
}

export { uid };
