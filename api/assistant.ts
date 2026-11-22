/**
 * Vercel serverless function — real, general-purpose AI assistant for guest mode.
 *
 * Uses the shared assistant engine (`server/src/services/generalAssistant.ts`)
 * so the deployed demo gets the same general + business answers as the Express API.
 */

import { assistantRequestSchema, generalAssistantFallback, runAssistant } from '../server/src/services/generalAssistant';

async function parseBody(req: Request): Promise<{ ok: true; data: { message: string; history: Array<{ role: 'user' | 'assistant'; content: string }>; businessContext?: unknown } } | { ok: false }> {
  const ct = req.headers.get('content-type') ?? '';
  let raw: unknown = null;
  if (ct.includes('application/json')) {
    try {
      raw = await req.json();
    } catch {
      raw = null;
    }
  }
  const parsed = assistantRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false };
  return { ok: true, data: parsed.data };
}

export default async function assistantHandler(req: Request): Promise<Response> {
  try {
    const parsed = await parseBody(req);
    if (!parsed.ok) {
      return Response.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const result = await runAssistant({
      message: parsed.data.message,
      history: parsed.data.history,
      businessContext: parsed.data.businessContext,
    });

    if (!result.answer) {
      const fallback = generalAssistantFallback({ message: parsed.data.message, history: parsed.data.history, businessContext: parsed.data.businessContext });
      return Response.json(fallback);
    }

    return Response.json(result);
  } catch {
    return Response.json({ answer: 'I could not reach AI services right now. Please try again later.' });
  }
}
