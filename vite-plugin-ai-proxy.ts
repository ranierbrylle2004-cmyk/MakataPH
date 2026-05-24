import type { Plugin, ViteDevServer } from 'vite';
import { generateGeminiText, type ChatTurn } from './shared/geminiApi';

function readBody(req: import('http').IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function attachAiRoutes(server: ViteDevServer, apiKey: string) {
  server.middlewares.use(async (req, res, next) => {
    const url = req.url?.split('?')[0];
    if (!url?.startsWith('/api/ai/')) return next();
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    try {
      const raw = await readBody(req);
      const body = JSON.parse(raw || '{}');

      if (url === '/api/ai/chat') {
        const { message, conversationHistory = [], examType } = body as {
          message?: string;
          conversationHistory?: ChatTurn[];
          examType?: string;
        };
        if (!message?.trim()) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'message is required' }));
          return;
        }

        const result = await generateGeminiText(apiKey, {
          message: message.trim(),
          history: conversationHistory,
          examType,
        });

        if ('text' in result) {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ message: result.text, role: 'ai', model: result.model }));
          return;
        }

        res.statusCode = 500;
        res.end(JSON.stringify({ error: result.error }));
        return;
      }

      if (url === '/api/ai/process-pdf') {
        const { pdfText, generateOptions } = body as {
          pdfText?: string;
          generateOptions?: { practice?: boolean; mockExams?: boolean; formulas?: boolean };
        };
        if (!pdfText?.trim()) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'pdfText is required' }));
          return;
        }

        let prompt = 'Based on the following study material, generate:\n\n';
        if (generateOptions?.practice) {
          prompt += '- 10 practice questions with 4 options each and the correct answer\n';
        }
        if (generateOptions?.mockExams) {
          prompt += '- 5 challenging mock exam questions with answers\n';
        }
        if (generateOptions?.formulas) {
          prompt += '- Key formulas and concepts to remember\n';
        }
        prompt += `\nFormat your response as JSON with keys: practiceQuestions, mockExamQuestions, formulas.\n\nStudy Material:\n${pdfText.substring(0, 3000)}`;

        const result = await generateGeminiText(apiKey, {
          systemPrompt:
            'You are an educational content generator for Filipino board exam preparation. Output valid JSON only.',
          message: prompt,
          maxOutputTokens: 2000,
          temperature: 0.5,
        });

        if ('text' in result) {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ content: result.text, success: true }));
          return;
        }

        res.statusCode = 500;
        res.end(JSON.stringify({ error: result.error }));
        return;
      }

      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not found' }));
    } catch (err) {
      res.statusCode = 500;
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : 'Internal server error',
        }),
      );
    }
  });
}

export function makataAiDevProxy(apiKey: string | undefined): Plugin {
  return {
    name: 'makata-ai-dev-proxy',
    configureServer(server) {
      if (!apiKey) {
        console.warn(
          '[makata-ai] No GEMINI_API_KEY in .env — AI chat will use Supabase only. Add GEMINI_API_KEY for local AI.',
        );
        return;
      }
      console.log('[makata-ai] Dev proxy enabled at /api/ai/chat');
      attachAiRoutes(server, apiKey);
    },
  };
}
