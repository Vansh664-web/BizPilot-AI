import { Router } from 'express';
import { validateBody } from '../middleware/validate';
import { generalAssistantFallback, runAssistant, assistantRequestSchema } from '../services/generalAssistant';
import { env } from '../env';

/** POST /api/assistant — real, general-purpose AI assistant used by Copilot and guest mode. */
export const assistantRouter = Router();

assistantRouter.post(
  '/assistant',
  validateBody(assistantRequestSchema),
  async (req, res, next) => {
    try {
      const parsed = assistantRequestSchema.parse(req.body);
      const result = await runAssistant({
        message: parsed.message,
        history: parsed.history,
        businessContext: parsed.businessContext,
        apiKey: env.GEMINI_API_KEY,
        model: env.GEMINI_MODEL,
      });
      if (!result.answer) {
        res.json(generalAssistantFallback({ message: parsed.message, history: parsed.history, businessContext: parsed.businessContext }));
        return;
      }
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);
