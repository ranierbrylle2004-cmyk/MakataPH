import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";

const SERVER_VERSION = "4.0";
const BASE = "/make-server-4588c445";

console.log(`[MakataPH Server v${SERVER_VERSION}] Starting...`);

// ─── Helpers ────────────────────────────────────────────────────────────────

async function hashPassword(password: string): Promise<string> {
  const encoded = new TextEncoder().encode(password);
  const hash = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function getAuthUser(c: any): Promise<any | null> {
  const token = c.req.header("X-Session-Token");
  if (!token) return null;
  const session = await kv.get(`session:${token}`);
  if (!session) return null;
  const parsed = JSON.parse(session);
  if (parsed.expiresAt < Date.now()) {
    await kv.del(`session:${token}`);
    return null;
  }
  const user = await kv.get(`user:${parsed.userId}`);
  return user ? JSON.parse(user) : null;
}

async function requireAuth(c: any): Promise<any | null> {
  const user = await getAuthUser(c);
  if (!user) {
    c.res = c.json({ error: "Unauthorized" }, 401);
    return null;
  }
  return user;
}

function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

// ─── Static review center data ───────────────────────────────────────────────

const REVIEW_CENTERS = [
  {
    id: "rc-1",
    name: "Philippine Review Institute",
    location: "Manila, Metro Manila",
    rating: 4.8,
    passingRate: 92,
    courses: ["Electrical Engineering", "Electronics Engineering", "Mechanical Engineering"],
    price: "₱8,500 – ₱12,000",
    description: "One of the top-rated review centers in Manila with 30+ years of experience.",
    contact: "+63 2 8123-4567",
    website: "https://example.com",
    verified: true,
  },
  {
    id: "rc-2",
    name: "EcriturePH Review Center",
    location: "Quezon City, Metro Manila",
    rating: 4.6,
    passingRate: 89,
    courses: ["Civil Engineering", "Architecture", "Chemical Engineering"],
    price: "₱7,000 – ₱10,500",
    description: "Specializing in civil and architecture board exam reviews with hands-on modules.",
    contact: "+63 2 8234-5678",
    website: "https://example.com",
    verified: true,
  },
  {
    id: "rc-3",
    name: "Summit Academic Excellence",
    location: "Cebu City, Cebu",
    rating: 4.7,
    passingRate: 91,
    courses: ["Nursing", "Medicine", "Pharmacy"],
    price: "₱6,500 – ₱9,000",
    description: "Premier health sciences review center in the Visayas region.",
    contact: "+63 32 412-3456",
    website: "https://example.com",
    verified: true,
  },
  {
    id: "rc-4",
    name: "Brainwave Review Academy",
    location: "Davao City, Davao del Sur",
    rating: 4.5,
    passingRate: 87,
    courses: ["Accountancy", "Management Accounting", "Internal Auditing"],
    price: "₱7,500 – ₱11,000",
    description: "Top accountancy board exam review center in Mindanao.",
    contact: "+63 82 234-5678",
    website: "https://example.com",
    verified: false,
  },
  {
    id: "rc-5",
    name: "TechBoard Review Hub",
    location: "Makati, Metro Manila",
    rating: 4.4,
    passingRate: 85,
    courses: ["Computer Engineering", "Electronics Engineering", "Information Technology"],
    price: "₱9,000 – ₱14,000",
    description: "Modern tech-focused review center with online and in-person sessions.",
    contact: "+63 2 8345-6789",
    website: "https://example.com",
    verified: true,
  },
  {
    id: "rc-6",
    name: "Apex Medical Review",
    location: "Pasig, Metro Manila",
    rating: 4.9,
    passingRate: 94,
    courses: ["Medicine", "Nursing", "Medical Technology"],
    price: "₱10,000 – ₱15,000",
    description: "Highest-rated medical review center with a 94% board passing rate.",
    contact: "+63 2 8456-7890",
    website: "https://example.com",
    verified: true,
  },
];

// ─── App ─────────────────────────────────────────────────────────────────────

const app = new Hono();

app.use("*", logger(console.log));
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization", "X-Session-Token"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// ─── Health ───────────────────────────────────────────────────────────────────

app.get(`${BASE}/health`, (c) => {
  return c.json({
    status: "ok",
    version: SERVER_VERSION,
    timestamp: new Date().toISOString(),
    hasGeminiKey: !!Deno.env.get("GEMINI_API_KEY"),
  });
});

// ─── Auth: Register ───────────────────────────────────────────────────────────

app.post(`${BASE}/auth/register`, async (c) => {
  try {
    const { name, email, password, examType } = await c.req.json();
    if (!name || !email || !password) {
      return c.json({ error: "name, email, and password are required" }, 400);
    }

    const existing = await kv.get(`auth:${email.toLowerCase()}`);
    if (existing) return c.json({ error: "Email already registered" }, 409);

    const userId = uid();
    const hashed = await hashPassword(password);
    const user = {
      id: userId,
      name,
      email: email.toLowerCase(),
      examType: examType || "General",
      createdAt: new Date().toISOString(),
    };
    const defaultProgress = {
      overallProgress: 0,
      quizzesCompleted: 0,
      avgScore: 0,
      studyHours: 0,
      totalScorePoints: 0,
      recentActivity: [],
    };
    const defaultSubjects = [
      { id: uid(), name: "Mathematics", progress: 0, color: "#3b82f6" },
      { id: uid(), name: "English", progress: 0, color: "#10b981" },
      { id: uid(), name: "Professional Subjects", progress: 0, color: "#f59e0b" },
      { id: uid(), name: "General Engineering", progress: 0, color: "#8b5cf6" },
    ];

    await kv.mset(
      [`user:${userId}`, `auth:${email.toLowerCase()}`, `progress:${userId}`, `subjects:${userId}`],
      [
        JSON.stringify(user),
        JSON.stringify({ userId, password: hashed }),
        JSON.stringify(defaultProgress),
        JSON.stringify(defaultSubjects),
      ],
    );

    const token = generateToken();
    await kv.set(
      `session:${token}`,
      JSON.stringify({ userId, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 }),
    );

    return c.json({ token, user }, 201);
  } catch (err) {
    console.error("Register error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ─── Auth: Login ──────────────────────────────────────────────────────────────

app.post(`${BASE}/auth/login`, async (c) => {
  try {
    const { email, password } = await c.req.json();
    if (!email || !password) {
      return c.json({ error: "email and password are required" }, 400);
    }

    const authRaw = await kv.get(`auth:${email.toLowerCase()}`);
    if (!authRaw) return c.json({ error: "Invalid credentials" }, 401);
    const auth = JSON.parse(authRaw);

    const hashed = await hashPassword(password);
    if (hashed !== auth.password) return c.json({ error: "Invalid credentials" }, 401);

    const userRaw = await kv.get(`user:${auth.userId}`);
    if (!userRaw) return c.json({ error: "User not found" }, 404);
    const user = JSON.parse(userRaw);

    const token = generateToken();
    await kv.set(
      `session:${token}`,
      JSON.stringify({ userId: auth.userId, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 }),
    );

    return c.json({ token, user });
  } catch (err) {
    console.error("Login error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ─── Auth: Logout ─────────────────────────────────────────────────────────────

app.post(`${BASE}/auth/logout`, async (c) => {
  const auth = c.req.header("Authorization");
  if (auth?.startsWith("Bearer ")) {
    await kv.del(`session:${auth.slice(7)}`);
  }
  return c.json({ success: true });
});

// ─── Auth: Me ─────────────────────────────────────────────────────────────────

app.get(`${BASE}/auth/me`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  return c.json({ user });
});

// ─── Auth: Update Profile ─────────────────────────────────────────────────────

app.put(`${BASE}/auth/profile`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const { name, examType } = await c.req.json();
    const updated = {
      ...user,
      ...(name ? { name } : {}),
      ...(examType ? { examType } : {}),
    };
    await kv.set(`user:${user.id}`, JSON.stringify(updated));
    return c.json({ user: updated });
  } catch (err) {
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ─── Subjects ─────────────────────────────────────────────────────────────────

app.get(`${BASE}/subjects`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const raw = await kv.get(`subjects:${user.id}`);
  return c.json({ subjects: raw ? JSON.parse(raw) : [] });
});

app.post(`${BASE}/subjects`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const { name, color } = await c.req.json();
    if (!name) return c.json({ error: "name is required" }, 400);
    const raw = await kv.get(`subjects:${user.id}`);
    const subjects = raw ? JSON.parse(raw) : [];
    const subject = { id: uid(), name, color: color || "#6b7280", progress: 0 };
    subjects.push(subject);
    await kv.set(`subjects:${user.id}`, JSON.stringify(subjects));
    return c.json({ subject }, 201);
  } catch (err) {
    return c.json({ error: "Internal server error" }, 500);
  }
});

app.put(`${BASE}/subjects/:id`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const id = c.req.param("id");
    const updates = await c.req.json();
    const raw = await kv.get(`subjects:${user.id}`);
    const subjects = raw ? JSON.parse(raw) : [];
    const idx = subjects.findIndex((s: any) => s.id === id);
    if (idx === -1) return c.json({ error: "Subject not found" }, 404);
    subjects[idx] = { ...subjects[idx], ...updates, id };
    await kv.set(`subjects:${user.id}`, JSON.stringify(subjects));
    return c.json({ subject: subjects[idx] });
  } catch (err) {
    return c.json({ error: "Internal server error" }, 500);
  }
});

app.delete(`${BASE}/subjects/:id`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const id = c.req.param("id");
    const raw = await kv.get(`subjects:${user.id}`);
    const subjects = (raw ? JSON.parse(raw) : []).filter((s: any) => s.id !== id);
    await kv.set(`subjects:${user.id}`, JSON.stringify(subjects));
    await kv.del(`questions:${id}:${user.id}`);
    await kv.del(`formulas:${id}:${user.id}`);
    return c.json({ success: true });
  } catch (err) {
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ─── Progress ─────────────────────────────────────────────────────────────────

app.get(`${BASE}/progress`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const raw = await kv.get(`progress:${user.id}`);
  const progress = raw
    ? JSON.parse(raw)
    : { overallProgress: 0, quizzesCompleted: 0, avgScore: 0, studyHours: 0, recentActivity: [] };
  return c.json({ progress });
});

app.post(`${BASE}/progress/quiz`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const { subjectId, subjectName, score, totalQuestions } = await c.req.json();
    if (score === undefined || !totalQuestions) {
      return c.json({ error: "score and totalQuestions are required" }, 400);
    }
    const raw = await kv.get(`progress:${user.id}`);
    const p = raw
      ? JSON.parse(raw)
      : { overallProgress: 0, quizzesCompleted: 0, avgScore: 0, studyHours: 0, totalScorePoints: 0, recentActivity: [] };

    const pct = Math.round((score / totalQuestions) * 100);
    p.quizzesCompleted = (p.quizzesCompleted || 0) + 1;
    p.totalScorePoints = (p.totalScorePoints || 0) + pct;
    p.avgScore = Math.round(p.totalScorePoints / p.quizzesCompleted);
    p.overallProgress = Math.min(100, Math.round((p.quizzesCompleted * p.avgScore) / 100));
    p.recentActivity = [
      {
        id: uid(),
        type: "quiz",
        subjectName: subjectName || "Unknown",
        score: pct,
        timestamp: new Date().toISOString(),
      },
      ...(p.recentActivity || []).slice(0, 19),
    ];

    // Update subject progress
    if (subjectId) {
      const sRaw = await kv.get(`subjects:${user.id}`);
      if (sRaw) {
        const subjects = JSON.parse(sRaw);
        const idx = subjects.findIndex((s: any) => s.id === subjectId);
        if (idx !== -1) {
          const current = subjects[idx].progress || 0;
          subjects[idx].progress = Math.min(100, Math.round((current + pct) / 2));
          await kv.set(`subjects:${user.id}`, JSON.stringify(subjects));
        }
      }
    }

    await kv.set(`progress:${user.id}`, JSON.stringify(p));
    return c.json({ progress: p });
  } catch (err) {
    return c.json({ error: "Internal server error" }, 500);
  }
});

app.post(`${BASE}/progress/study`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const { hours } = await c.req.json();
    if (!hours) return c.json({ error: "hours is required" }, 400);
    const raw = await kv.get(`progress:${user.id}`);
    const p = raw
      ? JSON.parse(raw)
      : { overallProgress: 0, quizzesCompleted: 0, avgScore: 0, studyHours: 0, recentActivity: [] };
    p.studyHours = (p.studyHours || 0) + Number(hours);
    p.recentActivity = [
      {
        id: uid(),
        type: "study",
        hours: Number(hours),
        timestamp: new Date().toISOString(),
      },
      ...(p.recentActivity || []).slice(0, 19),
    ];
    await kv.set(`progress:${user.id}`, JSON.stringify(p));
    return c.json({ progress: p });
  } catch (err) {
    return c.json({ error: "Internal server error" }, 500);
  }
});

// ─── Practice Questions ───────────────────────────────────────────────────────

app.get(`${BASE}/questions/:subjectId`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const subjectId = c.req.param("subjectId");
  const raw = await kv.get(`questions:${subjectId}:${user.id}`);
  return c.json({ questions: raw ? JSON.parse(raw) : [] });
});

app.post(`${BASE}/questions`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const { subjectId, questions } = await c.req.json();
    if (!subjectId || !Array.isArray(questions)) {
      return c.json({ error: "subjectId and questions[] are required" }, 400);
    }
    const stamped = questions.map((q: any) => ({ ...q, id: q.id || uid() }));
    await kv.set(`questions:${subjectId}:${user.id}`, JSON.stringify(stamped));
    return c.json({ saved: stamped.length }, 201);
  } catch (err) {
    return c.json({ error: "Internal server error" }, 500);
  }
});

app.delete(`${BASE}/questions/:subjectId`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const subjectId = c.req.param("subjectId");
  await kv.del(`questions:${subjectId}:${user.id}`);
  return c.json({ success: true });
});

// ─── Mock Exams ───────────────────────────────────────────────────────────────

app.get(`${BASE}/exams`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const raw = await kv.get(`exams:${user.id}`);
  return c.json({ exams: raw ? JSON.parse(raw) : [] });
});

app.post(`${BASE}/exams`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const { name, subjectId, subjectName, questions } = await c.req.json();
    if (!name || !Array.isArray(questions)) {
      return c.json({ error: "name and questions[] are required" }, 400);
    }
    const raw = await kv.get(`exams:${user.id}`);
    const exams = raw ? JSON.parse(raw) : [];
    const exam = {
      id: uid(),
      name,
      subjectId: subjectId || null,
      subjectName: subjectName || null,
      questions: questions.map((q: any) => ({ ...q, id: q.id || uid() })),
      createdAt: new Date().toISOString(),
    };
    exams.push(exam);
    await kv.set(`exams:${user.id}`, JSON.stringify(exams));
    return c.json({ exam }, 201);
  } catch (err) {
    return c.json({ error: "Internal server error" }, 500);
  }
});

app.post(`${BASE}/exams/:id/submit`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const id = c.req.param("id");
    const { answers } = await c.req.json();
    const raw = await kv.get(`exams:${user.id}`);
    const exams = raw ? JSON.parse(raw) : [];
    const exam = exams.find((e: any) => e.id === id);
    if (!exam) return c.json({ error: "Exam not found" }, 404);

    let correct = 0;
    const results = exam.questions.map((q: any, i: number) => {
      const userAnswer = answers?.[i];
      const isCorrect = userAnswer === q.answer;
      if (isCorrect) correct++;
      return { questionId: q.id, userAnswer, correctAnswer: q.answer, isCorrect };
    });

    const score = Math.round((correct / exam.questions.length) * 100);

    // Record progress
    const pRaw = await kv.get(`progress:${user.id}`);
    const p = pRaw
      ? JSON.parse(pRaw)
      : { overallProgress: 0, quizzesCompleted: 0, avgScore: 0, studyHours: 0, totalScorePoints: 0, recentActivity: [] };
    p.quizzesCompleted = (p.quizzesCompleted || 0) + 1;
    p.totalScorePoints = (p.totalScorePoints || 0) + score;
    p.avgScore = Math.round(p.totalScorePoints / p.quizzesCompleted);
    p.overallProgress = Math.min(100, Math.round((p.quizzesCompleted * p.avgScore) / 100));
    p.recentActivity = [
      {
        id: uid(),
        type: "exam",
        examName: exam.name,
        score,
        timestamp: new Date().toISOString(),
      },
      ...(p.recentActivity || []).slice(0, 19),
    ];
    await kv.set(`progress:${user.id}`, JSON.stringify(p));

    return c.json({ score, correct, total: exam.questions.length, results });
  } catch (err) {
    return c.json({ error: "Internal server error" }, 500);
  }
});

app.delete(`${BASE}/exams/:id`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const id = c.req.param("id");
  const raw = await kv.get(`exams:${user.id}`);
  const exams = (raw ? JSON.parse(raw) : []).filter((e: any) => e.id !== id);
  await kv.set(`exams:${user.id}`, JSON.stringify(exams));
  return c.json({ success: true });
});

// ─── Formulas ─────────────────────────────────────────────────────────────────

app.get(`${BASE}/formulas/:subjectId`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const subjectId = c.req.param("subjectId");
  const raw = await kv.get(`formulas:${subjectId}:${user.id}`);
  return c.json({ formulas: raw ? JSON.parse(raw) : [] });
});

app.post(`${BASE}/formulas`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  try {
    const { subjectId, formulas } = await c.req.json();
    if (!subjectId || !Array.isArray(formulas)) {
      return c.json({ error: "subjectId and formulas[] are required" }, 400);
    }
    const stamped = formulas.map((f: any) => ({ ...f, id: f.id || uid() }));
    await kv.set(`formulas:${subjectId}:${user.id}`, JSON.stringify(stamped));
    return c.json({ saved: stamped.length }, 201);
  } catch (err) {
    return c.json({ error: "Internal server error" }, 500);
  }
});

app.delete(`${BASE}/formulas/:subjectId`, async (c) => {
  const user = await getAuthUser(c);
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  const subjectId = c.req.param("subjectId");
  await kv.del(`formulas:${subjectId}:${user.id}`);
  return c.json({ success: true });
});

// ─── Review Centers ───────────────────────────────────────────────────────────

app.get(`${BASE}/review-centers`, (c) => {
  const { q, course } = c.req.query();
  let results = REVIEW_CENTERS;
  if (q) {
    const lower = q.toLowerCase();
    results = results.filter(
      (r) =>
        r.name.toLowerCase().includes(lower) ||
        r.location.toLowerCase().includes(lower),
    );
  }
  if (course) {
    const lower = course.toLowerCase();
    results = results.filter((r) =>
      r.courses.some((c) => c.toLowerCase().includes(lower)),
    );
  }
  return c.json({ reviewCenters: results, total: results.length });
});

app.get(`${BASE}/review-centers/:id`, (c) => {
  const id = c.req.param("id");
  const center = REVIEW_CENTERS.find((r) => r.id === id);
  if (!center) return c.json({ error: "Review center not found" }, 404);
  return c.json({ reviewCenter: center });
});

// ─── AI Chat ──────────────────────────────────────────────────────────────────

app.post(`${BASE}/ai/chat`, async (c) => {
  try {
    const { message, conversationHistory } = await c.req.json();
    if (!message) return c.json({ error: "message is required" }, 400);

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");

    if (!geminiKey && !openaiKey && !anthropicKey) {
      return c.json({
        error: "No AI provider configured. Add GEMINI_API_KEY in secrets.",
        hint: "Get a free key at https://aistudio.google.com/app/apikey",
      }, 500);
    }

    const systemPrompt =
      "You are an AI study assistant for MakataPH, helping Filipino students prepare for their board exams. Provide clear, helpful explanations and study tips. Be encouraging and supportive.";

    // Gemini (preferred — free)
    if (geminiKey) {
      try {
        const history = (conversationHistory || []).map((m: any) => `${m.role}: ${m.content}`).join("\n");
        const prompt = `${systemPrompt}\n\nConversation:\n${history}\n\nUser: ${message}\n\nAssistant:`;
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.7, maxOutputTokens: 600 },
            }),
          },
        );
        if (res.ok) {
          const data = await res.json();
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) return c.json({ message: text, role: "ai" });
        }
        console.error("Gemini chat failed:", res.status, await res.text().catch(() => ""));
      } catch (err) {
        console.error("Gemini chat error:", err);
      }
    }

    // OpenAI fallback
    if (openaiKey) {
      try {
        const messages = [
          { role: "system", content: systemPrompt },
          ...(conversationHistory || []),
          { role: "user", content: message },
        ];
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${openaiKey}` },
          body: JSON.stringify({ model: "gpt-3.5-turbo", messages, max_tokens: 600, temperature: 0.7 }),
        });
        if (res.ok) {
          const data = await res.json();
          return c.json({ message: data.choices[0].message.content, role: "ai" });
        }
      } catch (err) {
        console.error("OpenAI chat error:", err);
      }
    }

    // Anthropic fallback
    if (anthropicKey) {
      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": anthropicKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-3-5-sonnet-20241022",
            max_tokens: 600,
            system: systemPrompt,
            messages: [
              ...(conversationHistory || []).map((m: any) => ({
                role: m.role === "ai" ? "assistant" : "user",
                content: m.content,
              })),
              { role: "user", content: message },
            ],
          }),
        });
        if (res.ok) {
          const data = await res.json();
          return c.json({ message: data.content[0].text, role: "ai" });
        }
      } catch (err) {
        console.error("Anthropic chat error:", err);
      }
    }

    return c.json({ error: "All AI providers failed. Please try again later." }, 500);
  } catch (err: any) {
    console.error("Chat error:", err);
    return c.json({ error: "Internal server error: " + err.message }, 500);
  }
});

// ─── AI PDF Processing ────────────────────────────────────────────────────────

app.post(`${BASE}/ai/process-pdf`, async (c) => {
  try {
    const { pdfText, generateOptions } = await c.req.json();
    if (!pdfText) return c.json({ error: "pdfText is required" }, 400);

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");

    if (!geminiKey && !openaiKey && !anthropicKey) {
      return c.json({ error: "No AI provider configured." }, 500);
    }

    let prompt = "Based on the following study material, generate:\n\n";
    if (generateOptions?.practice) prompt += "- 10 practice questions with 4 options each and the correct answer\n";
    if (generateOptions?.mockExams) prompt += "- 5 challenging mock exam questions with answers\n";
    if (generateOptions?.formulas) prompt += "- Key formulas and concepts to remember\n";
    prompt += `\nFormat your response as JSON with keys: practiceQuestions, mockExamQuestions, formulas.\n\nStudy Material:\n${pdfText.substring(0, 3000)}`;

    const system = "You are an educational content generator for Filipino board exam preparation. Output valid JSON only.";

    if (geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${system}\n\n${prompt}` }] }],
              generationConfig: { temperature: 0.5, maxOutputTokens: 2000 },
            }),
          },
        );
        if (res.ok) {
          const data = await res.json();
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) return c.json({ content: text, success: true });
        }
      } catch (err) {
        console.error("Gemini PDF error:", err);
      }
    }

    if (openaiKey) {
      try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${openaiKey}` },
          body: JSON.stringify({
            model: "gpt-3.5-turbo",
            messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
            max_tokens: 2000,
            temperature: 0.5,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          return c.json({ content: data.choices[0].message.content, success: true });
        }
      } catch (err) {
        console.error("OpenAI PDF error:", err);
      }
    }

    if (anthropicKey) {
      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": anthropicKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-3-5-sonnet-20241022",
            max_tokens: 2000,
            system,
            messages: [{ role: "user", content: prompt }],
          }),
        });
        if (res.ok) {
          const data = await res.json();
          return c.json({ content: data.content[0].text, success: true });
        }
      } catch (err) {
        console.error("Anthropic PDF error:", err);
      }
    }

    return c.json({ error: "PDF processing failed. Please try again." }, 500);
  } catch (err: any) {
    console.error("PDF processing error:", err);
    return c.json({ error: "Internal server error: " + err.message }, 500);
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────

Deno.serve(app.fetch);
