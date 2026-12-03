import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './env';
import { errorHandler, notFound } from './middleware/error';
import type { RequestHandler } from 'express';

function lazyRouter(loader: () => Promise<{ [k: string]: any }>, exportName: string): RequestHandler {
  let mod: Promise<any> | null = null;
  return (req, res, next) => {
    mod ??= loader();
    mod.then((m) => {
      const router = m[exportName] ?? m.default;
      return router(req, res, next);
    }).catch(next);
  };
}

const healthRouter = lazyRouter(() => import('./routes/health'), 'healthRouter');
const productsRouter = lazyRouter(() => import('./routes/products'), 'productsRouter');
const stockMovementsRouter = lazyRouter(() => import('./routes/stockMovements'), 'stockMovementsRouter');
const workspaceRouter = lazyRouter(() => import('./routes/workspace'), 'workspaceRouter');
const demoRouter = lazyRouter(() => import('./routes/demo'), 'demoRouter');
const dashboardRouter = lazyRouter(() => import('./routes/dashboard'), 'dashboardRouter');
const transactionsRouter = lazyRouter(() => import('./routes/transactions'), 'transactionsRouter');
const contactsRouter = lazyRouter(() => import('./routes/contacts'), 'contactsRouter');
const expensesRouter = lazyRouter(() => import('./routes/expenses'), 'expensesRouter');
const paymentsRouter = lazyRouter(() => import('./routes/payments'), 'paymentsRouter');
const ocrRouter = lazyRouter(() => import('./routes/ocr'), 'ocrRouter');
const aiRouter = lazyRouter(() => import('./routes/ai'), 'aiRouter');
const assistantRouter = lazyRouter(() => import('./routes/assistant'), 'assistantRouter');
const aiOperatorRouter = lazyRouter(() => import('./routes/aiOperator'), 'aiOperatorRouter');
const voiceAgentRouter = lazyRouter(() => import('./routes/voiceAgent'), 'voiceAgentRouter');
const reportsRouter = lazyRouter(() => import('./routes/reports'), 'reportsRouter');
const automationsRouter = lazyRouter(() => import('./routes/automations'), 'automationsRouter');
const notificationsRouter = lazyRouter(() => import('./routes/notifications'), 'notificationsRouter');
const documentsRouter = lazyRouter(() => import('./routes/documents'), 'documentsRouter');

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
