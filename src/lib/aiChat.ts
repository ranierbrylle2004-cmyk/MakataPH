import { generateGeminiText, type ChatTurn } from './geminiApi';
import { apiFetch } from './api';

export type AiChatResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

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
  const { ok, data } = await apiFetch<{ messages?: Array<{ role: string; content: string }> }>(
    '/chat/history',
    { method: 'GET', token },
  );
  if (!ok || !data.messages?.length) return [];
  return data.messages.map((m) => ({
    role: (m.role === 'user' ? 'user' : 'ai') as 'user' | 'ai',
    content: m.content,
  }));
}

export async function sendAiChat(options: {
  message: string;
  conversationHistory: Array<{ role: 'user' | 'ai'; content: string }>;
  sessionToken?: string;
  examType?: string;
}): Promise<AiChatResult> {
  const { message, conversationHistory, sessionToken, examType } = options;
  const history = toApiHistory(conversationHistory);

  const { ok, data } = await apiFetch<{ message?: string; error?: string }>('/ai/chat', {
    method: 'POST',
    token: sessionToken,
    body: JSON.stringify({ message, conversationHistory: history, examType }),
  });

  if (ok && data.message) {
    return { ok: true, message: data.message };
  }

  if (import.meta.env.DEV && import.meta.env.VITE_GEMINI_API_KEY) {
    const clientKey = import.meta.env.VITE_GEMINI_API_KEY as string;
    const result = await generateGeminiText(clientKey, { message, history, examType });
    if ('text' in result) return { ok: true, message: result.text };
    return { ok: false, error: result.error };
  }

  return {
    ok: false,
    error:
      data.error ||
      'AI unavailable. Set GEMINI_API_KEY in Netlify and enable Netlify DB (npx netlify db init).',
  };
}

export async function processPdfWithAi(options: {
  pdfText: string;
  fileName?: string;
  subjectId?: string;
  generateOptions: { practice?: boolean; mockExams?: boolean; formulas?: boolean };
  sessionToken?: string;
}): Promise<{ ok: true; content: string } | { ok: false; error: string }> {
  const { ok, data } = await apiFetch<{ content?: string; error?: string }>('/ai/process-pdf', {
    method: 'POST',
    token: options.sessionToken,
    body: JSON.stringify({
      pdfText: options.pdfText.substring(0, 5000),
      fileName: options.fileName,
      subjectId: options.subjectId,
      generateOptions: options.generateOptions,
    }),
  });

  if (ok && data.content) return { ok: true, content: data.content };
  return { ok: false, error: data.error || 'PDF processing failed.' };
}
