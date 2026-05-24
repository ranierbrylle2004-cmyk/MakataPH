import type { Handler, HandlerEvent } from '@netlify/functions';
import { ensureSchema, getSql, uid } from './lib/db';
import {
  getAuthUser,
  createSession,
  deleteSession,
  hashPassword,
  seedDefaultSubjects,
  seedDefaultQuestions,
} from './lib/auth';
import { json, parseBody, apiPath, routeMatch, CORS } from './lib/http';
import { generateGeminiText, type ChatTurn } from '../../shared/geminiApi';

const VERSION = '1.0';

const REVIEW_CENTERS = [
  { id: 'rc-1', name: 'Philippine Review Institute', location: 'Manila, Metro Manila', rating: 4.8, passingRate: 92, courses: ['Electrical Engineering', 'Electronics Engineering', 'Mechanical Engineering'], price: '₱8,500 – ₱12,000', description: 'One of the top-rated review centers in Manila with 30+ years of experience.', verified: true },
  { id: 'rc-2', name: 'EcriturePH Review Center', location: 'Quezon City, Metro Manila', rating: 4.6, passingRate: 89, courses: ['Civil Engineering', 'Architecture', 'Chemical Engineering'], price: '₱7,000 – ₱10,500', description: 'Specializing in civil and architecture board exam reviews with hands-on modules.', verified: true },
  { id: 'rc-3', name: 'Summit Academic Excellence', location: 'Cebu City, Cebu', rating: 4.7, passingRate: 91, courses: ['Nursing', 'Medicine', 'Pharmacy'], price: '₱6,500 – ₱9,000', description: 'Premier health sciences review center in the Visayas region.', verified: true },
  { id: 'rc-4', name: 'Brainwave Review Academy', location: 'Davao City, Davao del Sur', rating: 4.5, passingRate: 87, courses: ['Accountancy', 'Management Accounting', 'Internal Auditing'], price: '₱7,500 – ₱11,000', description: 'Top accountancy board exam review center in Mindanao.', verified: false },
];

type AuthUser = { id: string; name: string; email: string; examType: string };

async function requireAuth(event: HandlerEvent) {
  const user = await getAuthUser(event);
  if (!user) return { error: json(401, { error: 'Unauthorized' }) };
  return { user: user as AuthUser };
}

async function ensureProgress(userId: string) {
  const sql = getSql();
  await sql`INSERT INTO user_progress (user_id) VALUES (${userId}) ON CONFLICT (user_id) DO NOTHING`;
}

async function loadProgress(userId: string) {
  const sql = getSql();
  await ensureProgress(userId);
  const [pRows, acts] = await Promise.all([
    sql`SELECT overall_progress, quizzes_completed, avg_score, study_hours FROM user_progress WHERE user_id = ${userId} LIMIT 1`,
    sql`SELECT id, activity_type, payload, created_at FROM activity_log WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT 20`,
  ]);
  const p = pRows[0] as { overall_progress: number; quizzes_completed: number; avg_score: number; study_hours: number } | undefined;
  const recentActivity = (acts as { id: string; activity_type: string; payload: Record<string, unknown>; created_at: Date }[]).map((a) => ({
    id: a.id,
    type: a.activity_type as 'quiz' | 'exam' | 'study',
    ...a.payload,
    timestamp: new Date(a.created_at).toISOString(),
  }));
  return {
    overallProgress: p?.overall_progress ?? 0,
    quizzesCompleted: p?.quizzes_completed ?? 0,
    avgScore: p?.avg_score ?? 0,
    studyHours: Number(p?.study_hours ?? 0),
    recentActivity,
  };
}

const DB_SETUP_HINT =
  'Create a free database at https://neon.tech, copy the pooled connection string, add it as DATABASE_URL in Netlify → Site configuration → Environment variables, then redeploy.';

async function handleRequest(event: HandlerEvent) {
  const dbUrl = process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL;
  if (!dbUrl) {
    return json(503, {
      error: 'Database not configured.',
      hint: DB_SETUP_HINT,
    });
  }

  await ensureSchema();
  const sql = getSql();
  const path = apiPath(event);
  const method = event.httpMethod;

  if (method === 'GET' && path === '/health') {
    let dbOk = false;
    try {
      await sql`SELECT 1 AS ok`;
      dbOk = true;
    } catch {
      dbOk = false;
    }
    return json(200, {
      status: 'ok',
      version: VERSION,
      timestamp: new Date().toISOString(),
      hasGeminiKey: !!process.env.GEMINI_API_KEY,
      hasDatabase: dbOk,
      provider: 'neon',
    });
  }

  if (method === 'POST' && path === '/auth/register') {
    const { name, email, password, examType } = parseBody<{ name?: string; email?: string; password?: string; examType?: string }>(event);
    if (!name || !email || !password) return json(400, { error: 'name, email, and password are required' });
    const norm = email.toLowerCase();
    const exists = await sql`SELECT id FROM users WHERE email = ${norm} LIMIT 1`;
    if (exists.length) return json(409, { error: 'Email already registered' });
    const userId = uid();
    const hash = await hashPassword(password);
    await sql`INSERT INTO users (id, name, email, password_hash, exam_type) VALUES (${userId}, ${name}, ${norm}, ${hash}, ${examType || 'General'})`;
    await seedDefaultSubjects(userId);
    await ensureProgress(userId);
    const token = await createSession(userId);
    return json(201, { token, user: { id: userId, name, email: norm, examType: examType || 'General' } });
  }

  if (method === 'POST' && path === '/auth/login') {
    const { email, password } = parseBody<{ email?: string; password?: string }>(event);
    if (!email || !password) return json(400, { error: 'email and password are required' });
    const rows = await sql`SELECT id, name, email, exam_type, password_hash FROM users WHERE email = ${email.toLowerCase()} LIMIT 1`;
    if (!rows.length) return json(401, { error: 'Invalid credentials' });
    const u = rows[0] as { id: string; name: string; email: string; exam_type: string; password_hash: string };
    if ((await hashPassword(password)) !== u.password_hash) return json(401, { error: 'Invalid credentials' });
    const token = await createSession(u.id);
    return json(200, { token, user: { id: u.id, name: u.name, email: u.email, examType: u.exam_type } });
  }

  if (method === 'POST' && path === '/auth/logout') {
    await deleteSession(event);
    return json(200, { success: true });
  }

  if (method === 'GET' && path === '/auth/me') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    return json(200, { user: auth.user });
  }

  if (method === 'PUT' && path === '/auth/profile') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const { name, examType } = parseBody<{ name?: string; examType?: string }>(event);
    if (name) await sql`UPDATE users SET name = ${name} WHERE id = ${auth.user.id}`;
    if (examType) await sql`UPDATE users SET exam_type = ${examType} WHERE id = ${auth.user.id}`;
    const updated = await getAuthUser(event);
    return json(200, { user: updated });
  }

  if (method === 'POST' && path === '/seed-questions') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const subjects = await sql`SELECT id, name FROM subjects WHERE user_id = ${auth.user.id}`;
    let seeded = 0;
    for (const s of subjects as { id: string; name: string }[]) {
      const existing = await sql`SELECT id FROM questions WHERE subject_id = ${s.id} LIMIT 1`;
      if (!existing.length) {
        await seedDefaultQuestions(auth.user.id, s.id, s.name);
        seeded++;
      }
    }
    return json(200, { seeded, message: `Seeded questions for ${seeded} subject(s)` });
  }

  if (method === 'GET' && path === '/subjects') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const rows = await sql`SELECT id, name, color, progress FROM subjects WHERE user_id = ${auth.user.id} ORDER BY created_at`;
    return json(200, { subjects: rows });
  }

  if (method === 'POST' && path === '/subjects') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const { name, color } = parseBody<{ name?: string; color?: string }>(event);
    if (!name) return json(400, { error: 'name is required' });
    const id = uid();
    await sql`INSERT INTO subjects (id, user_id, name, color) VALUES (${id}, ${auth.user.id}, ${name}, ${color || '#6b7280'})`;
    const subject = { id, name, color: color || '#6b7280', progress: 0 };
    return json(201, { subject });
  }

  const subParams = routeMatch(path, '/subjects/:id');
  if (subParams && method === 'PUT') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const updates = parseBody<{ name?: string; color?: string; progress?: number }>(event);
    const rows = await sql`SELECT id, name, color, progress FROM subjects WHERE id = ${subParams.id} AND user_id = ${auth.user.id} LIMIT 1`;
    if (!rows.length) return json(404, { error: 'Subject not found' });
    const cur = rows[0] as { name: string; color: string; progress: number };
    const name = updates.name ?? cur.name;
    const color = updates.color ?? cur.color;
    const progress = updates.progress ?? cur.progress;
    await sql`UPDATE subjects SET name = ${name}, color = ${color}, progress = ${progress} WHERE id = ${subParams.id}`;
    return json(200, { subject: { id: subParams.id, name, color, progress } });
  }

  if (subParams && method === 'DELETE') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const del = await sql`DELETE FROM subjects WHERE id = ${subParams.id} AND user_id = ${auth.user.id} RETURNING id`;
    if (!del.length) return json(404, { error: 'Subject not found' });
    return json(200, { success: true });
  }

  if (method === 'GET' && path === '/progress') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    return json(200, { progress: await loadProgress(auth.user.id) });
  }

  if (method === 'POST' && path === '/progress/quiz') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const { subjectId, subjectName, score, totalQuestions } = parseBody<{ subjectId?: string; subjectName?: string; score?: number; totalQuestions?: number }>(event);
    if (score === undefined || !totalQuestions) return json(400, { error: 'score and totalQuestions are required' });
    const pct = Math.round((score / totalQuestions) * 100);
    await ensureProgress(auth.user.id);
    const cur = await sql`SELECT quizzes_completed, avg_score, total_score_points FROM user_progress WHERE user_id = ${auth.user.id} LIMIT 1`;
    const p = cur[0] as { quizzes_completed: number; avg_score: number; total_score_points: number };
    const quizzes = (p?.quizzes_completed ?? 0) + 1;
    const totalPts = (p?.total_score_points ?? 0) + pct;
    const avg = Math.round(totalPts / quizzes);
    const overall = Math.min(100, Math.round((quizzes * avg) / 100));
    await sql`UPDATE user_progress SET quizzes_completed = ${quizzes}, total_score_points = ${totalPts}, avg_score = ${avg}, overall_progress = ${overall} WHERE user_id = ${auth.user.id}`;
    await sql`INSERT INTO activity_log (id, user_id, activity_type, payload) VALUES (${uid()}, ${auth.user.id}, 'quiz', ${JSON.stringify({ subjectName: subjectName || 'Unknown', score: pct })})`;
    if (subjectId) {
      const s = await sql`SELECT progress FROM subjects WHERE id = ${subjectId} AND user_id = ${auth.user.id} LIMIT 1`;
      if (s.length) {
        const prog = Math.min(100, Math.round(((s[0] as { progress: number }).progress + pct) / 2));
        await sql`UPDATE subjects SET progress = ${prog} WHERE id = ${subjectId}`;
      }
    }
    return json(200, { progress: await loadProgress(auth.user.id) });
  }

  if (method === 'POST' && path === '/progress/study') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const { hours } = parseBody<{ hours?: number }>(event);
    if (!hours) return json(400, { error: 'hours is required' });
    await ensureProgress(auth.user.id);
    await sql`UPDATE user_progress SET study_hours = study_hours + ${Number(hours)} WHERE user_id = ${auth.user.id}`;
    await sql`INSERT INTO activity_log (id, user_id, activity_type, payload) VALUES (${uid()}, ${auth.user.id}, 'study', ${JSON.stringify({ hours: Number(hours) })})`;
    return json(200, { progress: await loadProgress(auth.user.id) });
  }

  if (method === 'GET' && path === '/chat/history') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const rows = await sql`SELECT role, content FROM chat_messages WHERE user_id = ${auth.user.id} ORDER BY created_at ASC LIMIT 50`;
    const messages = (rows as { role: string; content: string }[]).map((m) => ({
      role: m.role === 'user' ? 'user' : 'ai',
      content: m.content,
    }));
    return json(200, { messages });
  }

  if (method === 'DELETE' && path === '/chat/history') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    await sql`DELETE FROM chat_messages WHERE user_id = ${auth.user.id}`;
    return json(200, { success: true });
  }

  if (method === 'POST' && path === '/ai/chat') {
    const { message, conversationHistory, examType } = parseBody<{ message?: string; conversationHistory?: ChatTurn[]; examType?: string }>(event);
    if (!message) return json(400, { error: 'message is required' });
    const key = process.env.GEMINI_API_KEY;
    if (!key) return json(500, { error: 'No AI provider configured. Add GEMINI_API_KEY.', hint: 'https://aistudio.google.com/app/apikey' });
    const user = await getAuthUser(event);
    const result = await generateGeminiText(key, { message, history: conversationHistory || [], examType: examType || user?.examType });
    if ('error' in result) return json(500, { error: result.error });
    if (user) {
      await sql`INSERT INTO chat_messages (id, user_id, role, content) VALUES (${uid()}, ${user.id}, 'user', ${message})`;
      await sql`INSERT INTO chat_messages (id, user_id, role, content) VALUES (${uid()}, ${user.id}, 'assistant', ${result.text})`;
    }
    return json(200, { message: result.text, role: 'ai', model: result.model });
  }

  if (method === 'POST' && path === '/ai/process-pdf') {
    const { pdfText, fileName, subjectId, generateOptions } = parseBody<{ pdfText?: string; fileName?: string; subjectId?: string; generateOptions?: { practice?: boolean; mockExams?: boolean; formulas?: boolean } }>(event);
    if (!pdfText) return json(400, { error: 'pdfText is required' });
    const key = process.env.GEMINI_API_KEY;
    if (!key) return json(500, { error: 'No AI provider configured.' });
    let prompt = 'Based on the following study material, generate:\n\n';
    if (generateOptions?.practice) prompt += '- 10 practice questions with 4 options each and the correct answer\n';
    if (generateOptions?.mockExams) prompt += '- 5 challenging mock exam questions with answers\n';
    if (generateOptions?.formulas) prompt += '- Key formulas and concepts to remember\n';
    prompt += `\nFormat your response as JSON with keys: practiceQuestions, mockExamQuestions, formulas.\n\nStudy Material:\n${pdfText.substring(0, 3000)}`;
    const result = await generateGeminiText(key, {
      systemPrompt: 'You are an educational content generator for Filipino board exam preparation. Output valid JSON only.',
      message: prompt,
      maxOutputTokens: 2000,
      temperature: 0.5,
    });
    if ('error' in result) return json(500, { error: result.error });
    const user = await getAuthUser(event);
    if (user) {
      await sql`INSERT INTO uploads (id, user_id, subject_id, file_name, file_text, ai_result) VALUES (${uid()}, ${user.id}, ${subjectId || null}, ${fileName || null}, ${pdfText.substring(0, 5000)}, ${JSON.stringify({ content: result.text })})`;
    }
    return json(200, { content: result.text, success: true });
  }

  if (method === 'GET' && path === '/review-centers') {
    const q = event.queryStringParameters?.q?.toLowerCase();
    const course = event.queryStringParameters?.course?.toLowerCase();
    let results = REVIEW_CENTERS;
    if (q) results = results.filter((r) => r.name.toLowerCase().includes(q) || r.location.toLowerCase().includes(q));
    if (course) results = results.filter((r) => r.courses.some((c) => c.toLowerCase().includes(course)));
    return json(200, { reviewCenters: results, total: results.length });
  }

  if (method === 'GET' && path.startsWith('/questions/')) {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const subjectId = path.split('/')[2];
    
    // Check if questions exist for this subject
    let rows = await sql`SELECT id, data FROM questions WHERE user_id = ${auth.user.id} AND subject_id = ${subjectId} LIMIT 1`;
    
    // If no questions exist, seed them
    if (!rows.length) {
      const subjectRows = await sql`SELECT name FROM subjects WHERE id = ${subjectId} AND user_id = ${auth.user.id}`;
      if (subjectRows.length) {
        const subject = subjectRows[0] as { name: string };
        await seedDefaultQuestions(auth.user.id, subjectId, subject.name);
      }
    }
    
    // Now fetch all questions for the quiz
    rows = await sql`SELECT id, data FROM questions WHERE user_id = ${auth.user.id} AND subject_id = ${subjectId} ORDER BY RANDOM() LIMIT 10`;
    const questions = (rows as { id: string; data: Record<string, unknown> }[]).map((r) => ({ id: r.id, ...r.data }));
    return json(200, { questions });
  }

  if (method === 'POST' && path === '/quiz/submit') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const { answers, subjectId, subjectName } = parseBody<{ answers?: Record<string, number>; subjectId?: string; subjectName?: string }>(event);
    if (!answers || !Object.keys(answers).length) return json(400, { error: 'answers are required' });

    let correct = 0;
    let total = 0;
    const results: Array<{ id: string; correct: boolean; explanation: string }> = [];

    for (const [qId, userAnswer] of Object.entries(answers)) {
      const qRows = await sql`SELECT data FROM questions WHERE id = ${qId} AND user_id = ${auth.user.id} LIMIT 1`;
      if (qRows.length) {
        const q = qRows[0] as { data: { correct: number; explanation: string } };
        const isCorrect = userAnswer === q.data.correct;
        if (isCorrect) correct++;
        total++;
        results.push({ id: qId, correct: isCorrect, explanation: q.data.explanation });
      }
    }

    const score = total > 0 ? Math.round((correct / total) * 100) : 0;
    
    await ensureProgress(auth.user.id);
    const pRows = await sql`SELECT quizzes_completed, avg_score, total_score_points FROM user_progress WHERE user_id = ${auth.user.id} LIMIT 1`;
    if (pRows.length) {
      const p = pRows[0] as { quizzes_completed: number; avg_score: number; total_score_points: number };
      const newQuizzes = p.quizzes_completed + 1;
      const newTotal = p.total_score_points + score;
      const newAvg = Math.round(newTotal / newQuizzes);
      await sql`UPDATE user_progress SET quizzes_completed = ${newQuizzes}, avg_score = ${newAvg}, total_score_points = ${newTotal} WHERE user_id = ${auth.user.id}`;
    }

    await sql`INSERT INTO activity_log (id, user_id, activity_type, payload) VALUES (${uid()}, ${auth.user.id}, 'quiz', ${JSON.stringify({ subjectName, score })})`;

    if (subjectId) {
      const sRows = await sql`SELECT progress FROM subjects WHERE id = ${subjectId} AND user_id = ${auth.user.id} LIMIT 1`;
      if (sRows.length) {
        const s = sRows[0] as { progress: number };
        const newProgress = Math.min(100, Math.round(((s.progress + score) / 2)));
        await sql`UPDATE subjects SET progress = ${newProgress} WHERE id = ${subjectId}`;
      }
    }

    return json(200, { score, correct, total, results });
  }

  if (method === 'GET' && path === '/exams') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const rows = await sql`SELECT id, name, subject_id, subject_name FROM exams WHERE user_id = ${auth.user.id} ORDER BY created_at DESC LIMIT 20`;
    return json(200, { exams: rows });
  }

  if (method === 'POST' && path === '/exams') {
    const auth = await requireAuth(event);
    if ('error' in auth) return auth.error;
    const { name, subjectId, subjectName } = parseBody<{ name?: string; subjectId?: string; subjectName?: string }>(event);
    if (!name) return json(400, { error: 'name is required' });

    let qRows;
    if (subjectId) {
      qRows = await sql`SELECT id, data FROM questions WHERE user_id = ${auth.user.id} AND subject_id = ${subjectId} ORDER BY RANDOM() LIMIT 20`;
    } else {
      qRows = await sql`SELECT id, data FROM questions WHERE user_id = ${auth.user.id} ORDER BY RANDOM() LIMIT 20`;
    }
    const questions = (qRows as { id: string; data: Record<string, unknown> }[]).map((r) => ({ id: r.id, ...r.data }));

    const examId = uid();
    await sql`INSERT INTO exams (id, user_id, name, subject_id, subject_name, questions) VALUES (${examId}, ${auth.user.id}, ${name}, ${subjectId || null}, ${subjectName || 'Full Exam'}, ${JSON.stringify(questions)})`;
    return json(201, { exam: { id: examId, name, subjectId, subjectName, questions } });
  }

  return json(404, { error: 'Not found', path });
}

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS, body: '' };
  }
  try {
    return await handleRequest(event);
  } catch (err) {
    console.error('API error:', err);
    if (err instanceof Error && err.message === 'DATABASE_NOT_CONFIGURED') {
      return json(503, { error: 'Database not configured.', hint: DB_SETUP_HINT });
    }
    return json(500, { error: 'Internal server error' });
  }
};
