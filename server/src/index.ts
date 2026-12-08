import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './env';
import { errorHandler, notFound } from './middleware/error';
import { healthRouter } from './routes/health';
import { productsRouter } from './routes/products';
import { stockMovementsRouter } from './routes/stockMovements';
import { workspaceRouter } from './routes/workspace';
import { demoRouter } from './routes/demo';
import { dashboardRouter } from './routes/dashboard';
import { transactionsRouter } from './routes/transactions';
import { contactsRouter } from './routes/contacts';
import { expensesRouter } from './routes/expenses';
import { paymentsRouter } from './routes/payments';
import { ocrRouter } from './routes/ocr';
import { aiRouter } from './routes/ai';
import { assistantRouter } from './routes/assistant';
import { aiOperatorRouter } from './routes/aiOperator';
import { voiceAgentRouter } from './routes/voiceAgent';
import { ttsRouter } from './routes/tts';
import { reportsRouter } from './routes/reports';
import { automationsRouter } from './routes/automations';
import { notificationsRouter } from './routes/notifications';
import { documentsRouter } from './routes/documents';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false, // SPA is served by Vite/static hosting; set CSP at the edge.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);

const allowedOrigins = new Set(
  env.CLIENT_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
);

// Vercel deployment URLs (same-project frontend + API)
for (const v of [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]) {
  if (v) allowedOrigins.add(v.startsWith('http') ? v : `https://${v}`);
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      // Allow same-origin and Vercel preview domains for this project
      if (origin.endsWith('.vercel.app')) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => req.path === '/health',
    message: {
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' },
    },
  }),
);

app.use('/api', healthRouter);
app.use('/api', workspaceRouter);
app.use('/api/demo', demoRouter);
app.use('/api', dashboardRouter);
app.use('/api/transactions', transactionsRouter);
app.use('/api/contacts', contactsRouter);
app.use('/api/expenses', expensesRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/ocr', ocrRouter);
app.use('/api', assistantRouter);
app.use('/api/ai', aiRouter);
app.use('/api/ai', aiOperatorRouter);
app.use('/api/ai', voiceAgentRouter);
app.use('/api/ai', ttsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/automations', automationsRouter);
app.use('/api', notificationsRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/products', productsRouter);
app.use('/api/stock-movements', stockMovementsRouter);

// ---- Production: serve the built SPA from the same origin -------------------
const clientDist = resolve(__dirname, '../../client/dist');
if (!process.env.VERCEL && existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: '1h', index: false }));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(resolve(clientDist, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);

if (!process.env.VERCEL) {
  const server = app.listen(env.PORT, () => {
    console.log(`[api] ${env.APP_NAME} listening on http://localhost:${env.PORT}`);
    console.log(`[api] env=${env.NODE_ENV} origins=${Array.from(allowedOrigins).join(', ')}`);
  });

  function shutdown(signal: string): void {
    console.log(`[api] ${signal} received, shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

export default app;
export { app };
