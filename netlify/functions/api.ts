import type { Handler, HandlerEvent, HandlerResponse } from '@netlify/functions';
import { ensureSchema, getSql, uid } from './lib/db';
import {
  createSession,
  deleteSession,
  getAuthUser,
  hashPassword,
  initUserProgress,
  seedDefaultSubjects,
  type AuthUser,
} from './lib/auth';
import { CORS, json, parseBody, apiPath, routeMatch } from './lib/http';
import { REVIEW_CENTERS } from './lib/reviewCenters';
import { generateGeminiText } from '../../shared/geminiApi';

async function getProgressPayload(userId: string) {
  const sql = getSql();
  const rows = await sql`SELECT * FROM user_progress WHERE user_id = ${userId} LIMIT 1`;
  const p = rows[0] as {
    overall_progress: number;
    quizzes_completed: number;
    avg_score: number;
    study_hours: string | number;
  } | undefined;

  const activity = await sql`
    SELECT id, activity_type, payload, created_at
    FROM activity_log
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
    LIMIT 20
  `;

  return {
    overallProgress: p?.overall_progress ?? 0,
    quizzesCompleted: p?.quizzes_completed ?? 0,
    avgScore: p?.avg_score ?? 0,
    studyHours: Number(p?.study_hours ?? 0),
    recentActivity: activity.map((a) => {
      const row = a as { id: string; activity_type: string; payload: Record<string, unknown>; created_at: Date };
      return {
        id: row.id,
        type: row.activity_type,
        ...row.payload,
        timestamp: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      };
    }),
  };
}

async function logActivity(userId: string, type: string, payload: Record<string, unknown>) {
  const sql = getSql();
  await sql`
    INSERT INTO activity_log (id, user_id, activity_type, payload)
    VALUES (${uid()}, ${userId}, ${type}, ${JSON.stringify(payload)})
  `;
}

async function handleRequest(event: HandlerEvent): Promise<HandlerResponse> {
  await ensureSchema();

  const method = event.httpMethod;
  const path = apiPath(event);
  const sql = getSql();

  // ─── Health ───────────────────────────────────────────────────────────────
  if (method === 'GET' && path === '/health') {
    return json(200, {
      status: 'ok',
      database: 'netlify-db',
      hasGeminiKey: !!process.env.GEMINI_API_KEY,
      timestamp: new Date().toISOString(),
    });
  }

  // ─── Auth: Register ───────────────────────────────────────────────────────
  if (method === 'POST' && path === '/auth/register') {
    const body = parseBody<{ name?: string; email?: string; password?: string; examType?: string }>(event);
    if (!body.name || !body.email || !body.password) {
      return json(400, { error: 'name, email, and password are required' });
    }
    const email = body.email.toLowerCase();
    const existing = await sql`SELECT id FROM users WHERE email = ${email} LIMIT 1`;
    if (existing.length) return json(409, { error: 'Email already registered' });

    const userId = uid();
    const passwordHash = await hashPassword(body.password);
    await sql`
      INSERT INTO users (id, name, email, password_hash, exam_type)
      VALUES (${userId}, ${body.name}, ${email}, ${passwordHash}, ${body.examType || 'General'})
    `;
    await initUserProgress(userId);
    await seedDefaultSubjects(userId);
    const token = await createSession(userId);
    const user: AuthUser = {
      id: userId,
      name: body.name,
      email,
      examType: body.examType || 'General',
    };
    return json(201, { token, user });
  }

  // ─── Auth: Login ──────────────────────────────────────────────────────────
  if (method === 'POST' && path === '/auth/login') {
    const body = parseBody<{ email?: string; password?: string }>(event);
    if (!body.email || !body.password) {
      return json(400, { error: 'email and password are required' });
    }
    const email = body.email.toLowerCase();
    const rows = await sql`SELECT id, name, email, password_hash, exam_type FROM users WHERE email = ${email} LIMIT 1`;
    if (!rows.length) return json(401, { error: 'Invalid credentials' });
    const row = rows[0] as { id: string; name: string; email: string; password_hash: string; exam_type: string };
    const hashed = await hashPassword(body.password);
    if (hashed !== row.password_hash) return json(401, { error: 'Invalid credentials' });
    const token = await createSession(row.id);
    return json(200, {
      token,
      user: { id: row.id, name: row.name, email: row.email, examType: row.exam_type },
    });
  }

  // ─── Auth: Logout ─────────────────────────────────────────────────────────
  if (method === 'POST' && path === '/auth/logout') {
    await deleteSession(event);
    return json(200, { success: true });
  }

  // ─── Auth: Me ─────────────────────────────────────────────────────────────
  if (method === 'GET' && path === '/auth/me') {
    const user = await getAuthUser(event);
    if (!user) return json(401, { error: 'Unauthorized' });
    return json(200, { user });
  }

  // ─── Auth: Profile ────────────────────────────────────────────────────────
  if (method === 'PUT' && path === '/auth/profile') {
    const user = await getAuthUser(event);
    if (!user) return json(401, { error: 'Unauthorized' });
    const body = parseBody<{ name?: string; examType?: string }>(event);
    const name = body.name ?? user.name;
    const examType = body.examType ?? user.examType;
    await sql`UPDATE users SET name = ${name}, exam_type = ${examType} WHERE id = ${user.id}`;
    return json(200, { user: { ...user, name, examType } });
  }

  const user = await getAuthUser(event);

  // ─── Subjects ─────────────────────────────────────────────────────────────
  if (method === 'GET' && path === '/subjects') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const rows = await sql`
      SELECT id, name, color, progress FROM subjects WHERE user_id = ${user.id} ORDER BY created_at ASC
    `;
    return json(200, {
      subjects: rows.map((s) => {
        const r = s as { id: string; name: string; color: string; progress: number };
        return { id: r.id, name: r.name, color: r.color, progress: r.progress };
      }),
    });
  }

  if (method === 'POST' && path === '/subjects') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const body = parseBody<{ name?: string; color?: string }>(event);
    if (!body.name) return json(400, { error: 'name is required' });
    const id = uid();
    const color = body.color || '#6b7280';
    await sql`
      INSERT INTO subjects (id, user_id, name, color, progress)
      VALUES (${id}, ${user.id}, ${body.name}, ${color}, 0)
    `;
    return json(201, { subject: { id, name: body.name, color, progress: 0 } });
  }

  const subjectMatch = routeMatch(path, '/subjects/:id');
  if (subjectMatch && user) {
    const subjectId = subjectMatch.id;
    if (method === 'PUT') {
      const body = parseBody<{ name?: string; color?: string; progress?: number }>(event);
      const existing = await sql`SELECT id FROM subjects WHERE id = ${subjectId} AND user_id = ${user.id} LIMIT 1`;
      if (!existing.length) return json(404, { error: 'Subject not found' });
      if (body.name !== undefined) await sql`UPDATE subjects SET name = ${body.name} WHERE id = ${subjectId}`;
      if (body.color !== undefined) await sql`UPDATE subjects SET color = ${body.color} WHERE id = ${subjectId}`;
      if (body.progress !== undefined) await sql`UPDATE subjects SET progress = ${body.progress} WHERE id = ${subjectId}`;
      const [updated] = await sql`SELECT id, name, color, progress FROM subjects WHERE id = ${subjectId}`;
      const r = updated as { id: string; name: string; color: string; progress: number };
      return json(200, { subject: { id: r.id, name: r.name, color: r.color, progress: r.progress } });
    }
    if (method === 'DELETE') {
      await sql`DELETE FROM questions WHERE subject_id = ${subjectId} AND user_id = ${user.id}`;
      await sql`DELETE FROM formulas WHERE subject_id = ${subjectId} AND user_id = ${user.id}`;
      await sql`DELETE FROM subjects WHERE id = ${subjectId} AND user_id = ${user.id}`;
      return json(200, { success: true });
    }
  }

  // ─── Progress ─────────────────────────────────────────────────────────────
  if (method === 'GET' && path === '/progress') {
    if (!user) return json(401, { error: 'Unauthorized' });
    return json(200, { progress: await getProgressPayload(user.id) });
  }

  if (method === 'POST' && path === '/progress/quiz') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const body = parseBody<{ subjectId?: string; subjectName?: string; score?: number; totalQuestions?: number }>(event);
    if (body.score === undefined || !body.totalQuestions) {
      return json(400, { error: 'score and totalQuestions are required' });
    }
    const pct = Math.round((body.score / body.totalQuestions) * 100);
    const [p] = await sql`SELECT * FROM user_progress WHERE user_id = ${user.id}`;
    const row = p as { quizzes_completed: number; total_score_points: number; avg_score: number } | undefined;
    const quizzes = (row?.quizzes_completed ?? 0) + 1;
    const totalPts = (row?.total_score_points ?? 0) + pct;
    const avg = Math.round(totalPts / quizzes);
    const overall = Math.min(100, Math.round((quizzes * avg) / 100));
    await sql`
      INSERT INTO user_progress (user_id, quizzes_completed, total_score_points, avg_score, overall_progress)
      VALUES (${user.id}, ${quizzes}, ${totalPts}, ${avg}, ${overall})
      ON CONFLICT (user_id) DO UPDATE SET
        quizzes_completed = ${quizzes},
        total_score_points = ${totalPts},
        avg_score = ${avg},
        overall_progress = ${overall}
    `;
    if (body.subjectId) {
      const [sub] = await sql`SELECT progress FROM subjects WHERE id = ${body.subjectId} AND user_id = ${user.id}`;
      if (sub) {
        const current = (sub as { progress: number }).progress || 0;
        const newProg = Math.min(100, Math.round((current + pct) / 2));
        await sql`UPDATE subjects SET progress = ${newProg} WHERE id = ${body.subjectId}`;
      }
    }
    await logActivity(user.id, 'quiz', { subjectName: body.subjectName || 'Unknown', score: pct });
    return json(200, { progress: await getProgressPayload(user.id) });
  }

  if (method === 'POST' && path === '/progress/study') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const body = parseBody<{ hours?: number }>(event);
    if (!body.hours) return json(400, { error: 'hours is required' });
    const [p] = await sql`SELECT study_hours FROM user_progress WHERE user_id = ${user.id}`;
    const hours = Number((p as { study_hours: number } | undefined)?.study_hours ?? 0) + Number(body.hours);
    await sql`
      INSERT INTO user_progress (user_id, study_hours) VALUES (${user.id}, ${hours})
      ON CONFLICT (user_id) DO UPDATE SET study_hours = ${hours}
    `;
    await logActivity(user.id, 'study', { hours: Number(body.hours) });
    return json(200, { progress: await getProgressPayload(user.id) });
  }

  // ─── Chat history ─────────────────────────────────────────────────────────
  if (method === 'GET' && path === '/chat/history') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const rows = await sql`
      SELECT role, content, created_at FROM chat_messages
      WHERE user_id = ${user.id}
      ORDER BY created_at ASC
      LIMIT 200
    `;
  const messages = rows.map((m) => {
      const r = m as { role: string; content: string };
      return { role: r.role === 'assistant' ? 'ai' : r.role, content: r.content };
    });
    return json(200, { messages });
  }

  if (method === 'DELETE' && path === '/chat/history') {
    if (!user) return json(401, { error: 'Unauthorized' });
    await sql`DELETE FROM chat_messages WHERE user_id = ${user.id}`;
    return json(200, { success: true });
  }

  // ─── Uploads ────────────────────────────────────────────────────────────────
  if (method === 'GET' && path === '/uploads') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const rows = await sql`
      SELECT id, subject_id, file_name, created_at FROM uploads
      WHERE user_id = ${user.id}
      ORDER BY created_at DESC
      LIMIT 50
    `;
    return json(200, { uploads: rows });
  }

  // ─── Questions ────────────────────────────────────────────────────────────
  const qMatch = routeMatch(path, '/questions/:subjectId');
  if (qMatch && user) {
    const subjectId = qMatch.subjectId;
    if (method === 'GET') {
      const rows = await sql`
        SELECT data FROM questions WHERE user_id = ${user.id} AND subject_id = ${subjectId}
      `;
      return json(200, { questions: rows.map((r) => (r as { data: unknown }).data) });
    }
    if (method === 'DELETE') {
      await sql`DELETE FROM questions WHERE user_id = ${user.id} AND subject_id = ${subjectId}`;
      return json(200, { success: true });
    }
  }

  if (method === 'POST' && path === '/questions') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const body = parseBody<{ subjectId?: string; questions?: unknown[] }>(event);
    if (!body.subjectId || !Array.isArray(body.questions)) {
      return json(400, { error: 'subjectId and questions[] are required' });
    }
    await sql`DELETE FROM questions WHERE user_id = ${user.id} AND subject_id = ${body.subjectId}`;
    for (const q of body.questions) {
      const item = q as { id?: string };
      await sql`
        INSERT INTO questions (id, user_id, subject_id, data)
        VALUES (${item.id || uid()}, ${user.id}, ${body.subjectId}, ${JSON.stringify(q)})
      `;
    }
    return json(201, { saved: body.questions.length });
  }

  // ─── Formulas ─────────────────────────────────────────────────────────────
  const fMatch = routeMatch(path, '/formulas/:subjectId');
  if (fMatch && user) {
    const subjectId = fMatch.subjectId;
    if (method === 'GET') {
      const rows = await sql`
        SELECT data FROM formulas WHERE user_id = ${user.id} AND subject_id = ${subjectId}
      `;
      return json(200, { formulas: rows.map((r) => (r as { data: unknown }).data) });
    }
    if (method === 'DELETE') {
      await sql`DELETE FROM formulas WHERE user_id = ${user.id} AND subject_id = ${subjectId}`;
      return json(200, { success: true });
    }
  }

  if (method === 'POST' && path === '/formulas') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const body = parseBody<{ subjectId?: string; formulas?: unknown[] }>(event);
    if (!body.subjectId || !Array.isArray(body.formulas)) {
      return json(400, { error: 'subjectId and formulas[] are required' });
    }
    await sql`DELETE FROM formulas WHERE user_id = ${user.id} AND subject_id = ${body.subjectId}`;
    for (const f of body.formulas) {
      const item = f as { id?: string };
      await sql`
        INSERT INTO formulas (id, user_id, subject_id, data)
        VALUES (${item.id || uid()}, ${user.id}, ${body.subjectId}, ${JSON.stringify(f)})
      `;
    }
    return json(201, { saved: body.formulas.length });
  }

  // ─── Exams ────────────────────────────────────────────────────────────────
  if (method === 'GET' && path === '/exams') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const rows = await sql`
      SELECT id, name, subject_id, subject_name, questions, created_at FROM exams WHERE user_id = ${user.id}
    `;
    return json(200, {
      exams: rows.map((e) => {
        const r = e as { id: string; name: string; subject_id: string | null; subject_name: string | null; questions: unknown; created_at: Date };
        return {
          id: r.id,
          name: r.name,
          subjectId: r.subject_id,
          subjectName: r.subject_name,
          questions: r.questions,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
        };
      }),
    });
  }

  if (method === 'POST' && path === '/exams') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const body = parseBody<{ name?: string; subjectId?: string; subjectName?: string; questions?: unknown[] }>(event);
    if (!body.name || !Array.isArray(body.questions)) {
      return json(400, { error: 'name and questions[] are required' });
    }
    const id = uid();
    const stamped = body.questions.map((q) => ({ ...(q as object), id: (q as { id?: string }).id || uid() }));
    await sql`
      INSERT INTO exams (id, user_id, name, subject_id, subject_name, questions)
      VALUES (${id}, ${user.id}, ${body.name}, ${body.subjectId || null}, ${body.subjectName || null}, ${JSON.stringify(stamped)})
    `;
    return json(201, {
      exam: {
        id,
        name: body.name,
        subjectId: body.subjectId || null,
        subjectName: body.subjectName || null,
        questions: stamped,
        createdAt: new Date().toISOString(),
      },
    });
  }

  const examMatch = routeMatch(path, '/exams/:id/submit');
  if (examMatch && method === 'POST' && user) {
    const examId = examMatch.id;
    const body = parseBody<{ answers?: unknown[] }>(event);
    const [examRow] = await sql`SELECT name, questions FROM exams WHERE id = ${examId} AND user_id = ${user.id}`;
    if (!examRow) return json(404, { error: 'Exam not found' });
    const exam = examRow as { name: string; questions: Array<{ id: string; answer: unknown }> };
    let correct = 0;
    const results = exam.questions.map((q, i) => {
      const userAnswer = body.answers?.[i];
      const isCorrect = userAnswer === q.answer;
      if (isCorrect) correct++;
      return { questionId: q.id, userAnswer, correctAnswer: q.answer, isCorrect };
    });
    const score = Math.round((correct / exam.questions.length) * 100);
    const [p] = await sql`SELECT * FROM user_progress WHERE user_id = ${user.id}`;
    const row = p as { quizzes_completed: number; total_score_points: number } | undefined;
    const quizzes = (row?.quizzes_completed ?? 0) + 1;
    const totalPts = (row?.total_score_points ?? 0) + score;
    const avg = Math.round(totalPts / quizzes);
    const overall = Math.min(100, Math.round((quizzes * avg) / 100));
    await sql`
      INSERT INTO user_progress (user_id, quizzes_completed, total_score_points, avg_score, overall_progress)
      VALUES (${user.id}, ${quizzes}, ${totalPts}, ${avg}, ${overall})
      ON CONFLICT (user_id) DO UPDATE SET
        quizzes_completed = ${quizzes}, total_score_points = ${totalPts}, avg_score = ${avg}, overall_progress = ${overall}
    `;
    await logActivity(user.id, 'exam', { examName: exam.name, score });
    return json(200, { score, correct, total: exam.questions.length, results });
  }

  const examDelMatch = routeMatch(path, '/exams/:id');
  if (examDelMatch && method === 'DELETE' && user) {
    await sql`DELETE FROM exams WHERE id = ${examDelMatch.id} AND user_id = ${user.id}`;
    return json(200, { success: true });
  }

  // ─── Review centers ───────────────────────────────────────────────────────
  if (method === 'GET' && path === '/review-centers') {
    const params = event.queryStringParameters || {};
    let results = REVIEW_CENTERS;
    if (params.q) {
      const lower = params.q.toLowerCase();
      results = results.filter(
        (r) => r.name.toLowerCase().includes(lower) || r.location.toLowerCase().includes(lower),
      );
    }
    if (params.course) {
      const lower = params.course.toLowerCase();
      results = results.filter((r) => r.courses.some((c) => c.toLowerCase().includes(lower)));
    }
    return json(200, { reviewCenters: results, total: results.length });
  }

  const rcMatch = routeMatch(path, '/review-centers/:id');
  if (rcMatch && method === 'GET') {
    const center = REVIEW_CENTERS.find((r) => r.id === rcMatch.id);
    if (!center) return json(404, { error: 'Review center not found' });
    return json(200, { reviewCenter: center });
  }

  // ─── AI Chat ──────────────────────────────────────────────────────────────
  if (method === 'POST' && path === '/ai/chat') {
    const body = parseBody<{
      message?: string;
      conversationHistory?: Array<{ role: string; content: string }>;
      examType?: string;
    }>(event);
    if (!body.message?.trim()) return json(400, { error: 'message is required' });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return json(500, {
        error: 'GEMINI_API_KEY is not set. Add it in Netlify environment variables.',
      });
    }

    const result = await generateGeminiText(apiKey, {
      message: body.message.trim(),
      history: body.conversationHistory ?? [],
      examType: body.examType,
    });

    if ('error' in result) return json(500, { error: result.error });

    if (user) {
      await sql`
        INSERT INTO chat_messages (id, user_id, role, content)
        VALUES (${uid()}, ${user.id}, 'user', ${body.message.trim()})
      `;
      await sql`
        INSERT INTO chat_messages (id, user_id, role, content)
        VALUES (${uid()}, ${user.id}, 'ai', ${result.text})
      `;
    }

    return json(200, { message: result.text, role: 'ai', model: result.model });
  }

  // ─── AI PDF ───────────────────────────────────────────────────────────────
  if (method === 'POST' && path === '/ai/process-pdf') {
    if (!user) return json(401, { error: 'Unauthorized' });
    const body = parseBody<{
      pdfText?: string;
      fileName?: string;
      subjectId?: string;
      generateOptions?: { practice?: boolean; mockExams?: boolean; formulas?: boolean };
    }>(event);
    if (!body.pdfText?.trim()) return json(400, { error: 'pdfText is required' });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return json(500, { error: 'GEMINI_API_KEY is not set on Netlify.' });

    let prompt = 'Based on the following study material, generate:\n\n';
    if (body.generateOptions?.practice) prompt += '- 10 practice questions with 4 options each and the correct answer\n';
    if (body.generateOptions?.mockExams) prompt += '- 5 challenging mock exam questions with answers\n';
    if (body.generateOptions?.formulas) prompt += '- Key formulas and concepts to remember\n';
    prompt += `\nFormat your response as JSON with keys: practiceQuestions, mockExamQuestions, formulas.\n\nStudy Material:\n${body.pdfText.substring(0, 3000)}`;

    const result = await generateGeminiText(apiKey, {
      systemPrompt: 'You are an educational content generator for Filipino board exam preparation. Output valid JSON only.',
      message: prompt,
      maxOutputTokens: 2000,
      temperature: 0.5,
    });

    if ('error' in result) return json(500, { error: result.error });

    const uploadId = uid();
    await sql`
      INSERT INTO uploads (id, user_id, subject_id, file_name, file_text, ai_result)
      VALUES (${uploadId}, ${user.id}, ${body.subjectId || null}, ${body.fileName || null}, ${body.pdfText.substring(0, 10000)}, ${JSON.stringify({ content: result.text })})
    `;

    return json(200, { content: result.text, success: true, uploadId });
  }

  return json(404, { error: 'Not found', path, method });
}

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS, body: '' };
  }

  try {
    if (!process.env.NETLIFY_DATABASE_URL && !process.env.DATABASE_URL) {
      return json(503, {
        error: 'Database not configured. Run: npx netlify db init — or set DATABASE_URL in Netlify env.',
      });
    }
    return await handleRequest(event);
  } catch (err) {
    console.error('API error:', err);
    return json(500, {
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
};
