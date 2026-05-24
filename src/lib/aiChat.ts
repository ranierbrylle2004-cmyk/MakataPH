import { generateGeminiText, type ChatTurn } from './geminiApi';
import { API_BASE, apiHeaders } from './api';

export type AiChatResult = { ok: true; message: string } | { ok: false; error: string };

export function toApiHistory(
  messages: Array<{ role: 'user' | 'ai'; content: string }>,
): ChatTurn[] {
  return messages
    .filter((m, i) => !(i === 0 && m.role === 'ai'))
    .map((m) => ({
      role: m.role === 'ai' ? ('assistant' as const) : ('user' as const),
      content: m.content,
    }));
}

export async function fetchChatHistory(
  token: string,
): Promise<Array<{ role: 'user' | 'ai'; content: string }>> {
  const res = await fetch(`${API_BASE}/chat/history`, { headers: apiHeaders(token) });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.messages || []).map((m: { role: string; content: string }) => ({
    role: m.role === 'user' ? 'user' : 'ai',
    content: m.content,
  }));
}

export async function sendAiChat(options: {
  message: string;
  conversationHistory: Array<{ role: 'user' | 'ai'; content: string }>;
  sessionToken?: string;
  examType?: string;
}): Promise<AiChatResult> {
  const res = await fetch(`${API_BASE}/ai/chat`, {
    method: 'POST',
    headers: apiHeaders(options.sessionToken),
    body: JSON.stringify({
      message: options.message,
      conversationHistory: toApiHistory(options.conversationHistory),
      examType: options.examType,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok && data.message) return { ok: true, message: data.message };
  return { ok: false, error: data.error || 'AI unavailable. Set GEMINI_API_KEY on Netlify.' };
}

export async function processPdfWithAi(options: {
  pdfText: string;
  fileName?: string;
  subjectId?: string;
  generateOptions: { practice?: boolean; mockExams?: boolean; formulas?: boolean };
  sessionToken?: string;
}): Promise<{ ok: true; content: string } | { ok: false; error: string }> {
  const res = await fetch(`${API_BASE}/ai/process-pdf`, {
    method: 'POST',
    headers: apiHeaders(options.sessionToken),
    body: JSON.stringify({
      pdfText: options.pdfText.substring(0, 5000),
      fileName: options.fileName,
      subjectId: options.subjectId,
      generateOptions: options.generateOptions,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok && data.content) return { ok: true, content: data.content };
  return { ok: false, error: data.error || 'PDF processing failed.' };
}
