/**
 * Vercel serverless function — real, general-purpose AI assistant for guest mode.
 *
 * Uses the shared assistant engine (`server/src/services/generalAssistant.ts`)
 * so the deployed demo gets the same general + business answers as the Express API.
 */

import { assistantRequestSchema, generalAssistantFallback, runAssistant } from '../server/src/services/generalAssistant';

export default async function assistantHandler(
  req: { method?: string; headers?: Record<string, string | string[] | undefined>; on: (event: string, listener: () => void) => void },
  res: {
    statusCode?: number;
    setHeader: (name: string, value: string) => void;
    end: (body?: string) => void;
    json?: (data: unknown) => void;
    send?: (data: unknown) => void;
  },
) {
  const send = (status: number, data: unknown) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
  };

  try {
    if (req.method !== 'POST') {
      send(405, { error: 'Method not allowed.' });
      return;
    }

    const chunks: Buffer[] = [];
    for await (const chunk of req as unknown as AsyncIterable<Buffer>) {
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8');
    const parsed = assistantRequestSchema.safeParse(raw ? JSON.parse(raw) : null);
    if (!parsed.success) {
      send(400, { error: 'Invalid request body.' });
      return;
    }

    const result = await runAssistant({
      message: parsed.data.message,
      history: parsed.data.history,
      businessContext: parsed.data.businessContext,
    });

    send(result.answer ? 200 : 200, result.answer ? result : generalAssistantFallback({ message: parsed.data.message, history: parsed.data.history, businessContext: parsed.data.businessContext }));
  } catch {
    send(500, { answer: 'I could not reach AI services right now. Please try again later.' });
  }
}
