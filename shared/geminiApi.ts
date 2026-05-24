/** Shared Gemini REST client (browser, Netlify Functions, dev proxy). */

export const GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-flash-latest',
] as const;

export type ChatTurn = { role: 'user' | 'assistant' | 'model'; content: string };

const STUDY_SYSTEM_PROMPT =
  'You are an AI study assistant for MakataPH, helping Filipino students prepare for their board exams. Provide clear, helpful explanations and study tips. Be encouraging and supportive. Keep answers concise unless the student asks for detail.';

export function normalizeHistory(
  history: ChatTurn[],
  options?: { examType?: string },
): { role: 'user' | 'model'; parts: { text: string }[] }[] {
  const systemContext = options?.examType
    ? `The student is preparing for the ${options.examType} board exam.`
    : '';

  const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];

  for (const turn of history) {
    if (turn.role === 'assistant' || turn.role === 'model') {
      if (contents.length === 0) continue;
      contents.push({ role: 'model', parts: [{ text: turn.content }] });
    } else {
      contents.push({ role: 'user', parts: [{ text: turn.content }] });
    }
  }

  if (systemContext && contents.length > 0 && contents[0].role === 'user') {
    contents[0].parts[0].text = `${systemContext}\n\n${contents[0].parts[0].text}`;
  }

  return contents;
}

export async function generateGeminiText(
  apiKey: string,
  options: {
    systemPrompt?: string;
    message: string;
    history?: ChatTurn[];
    examType?: string;
    maxOutputTokens?: number;
    temperature?: number;
  },
): Promise<{ text: string; model: string } | { error: string }> {
  const {
    systemPrompt = STUDY_SYSTEM_PROMPT,
    message,
    history = [],
    examType,
    maxOutputTokens = 1024,
    temperature = 0.7,
  } = options;

  const contents = [
    ...normalizeHistory(history, { examType }),
    { role: 'user' as const, parts: [{ text: message }] },
  ];

  let lastError = 'No Gemini models available';

  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature, maxOutputTokens },
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text?.trim()) return { text: text.trim(), model };
      lastError = data?.candidates?.[0]?.finishReason || 'Empty response from model';
      continue;
    }

    lastError = data?.error?.message || `HTTP ${res.status}`;
    if (res.status === 401 || res.status === 403) break;
  }

  return { error: lastError };
}
