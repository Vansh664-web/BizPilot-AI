import { Router } from 'express';
import { isGeminiConfigured, isSupabaseConfigured, env } from '../env';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    name: env.APP_NAME,
    version: '1.0.0',
    phase: 'phase-11',
    env: env.NODE_ENV,
    services: {
      supabase: isSupabaseConfigured ? 'configured' : 'missing',
      gemini: isGeminiConfigured ? 'configured' : 'missing',
    },
    time: new Date().toISOString(),
  });
});
