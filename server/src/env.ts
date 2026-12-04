import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

// Supports server/.env, the repo-root .env (legacy) and npm workspace cwd.
for (const candidate of [
  resolve(process.cwd(), '.env'),
  resolve(process.cwd(), 'server/.env'),
  resolve(process.cwd(), '../.env'),
  resolve(__dirname, '../.env'),
]) {
  if (existsSync(candidate)) {
    loadEnv({ path: candidate });
    break;
  }
}

// Supabase's newer key names map onto the legacy names the rest of the app
// uses. `sb_publishable_*` is the anon key; `sb_secret_*` is the service key.
if (!process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_PUBLISHABLE_KEY) {
  process.env.SUPABASE_ANON_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
}
if (!process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_SECRET_KEY) {
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SECRET_KEY;
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),

  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().min(20).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(20).optional(),
  SUPABASE_SECRET_KEY: z.string().min(20).optional(),
  DATABASE_URL: z.string().optional(),

  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.1-flash-lite'),

  APP_NAME: z.string().default('BizPilot AI'),
});

// Treat empty strings as "unset". Copying .env.example verbatim must not
// crash startup — callers can then degrade gracefully with the warnings below.
for (const key of [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SECRET_KEY',
  'GEMINI_API_KEY',
  'DATABASE_URL',
] as const) {
  if (process.env[key] === '') delete process.env[key];
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;

const REQUIRED_IN_PRODUCTION = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'GEMINI_API_KEY',
] as const;

if (env.NODE_ENV === 'production') {
  const missing = REQUIRED_IN_PRODUCTION.filter((key) => !env[key]);
  if (missing.length > 0) {
    console.error(`Missing required production variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

export const isSupabaseConfigured = Boolean(
  env.SUPABASE_URL && env.SUPABASE_ANON_KEY && env.SUPABASE_SERVICE_ROLE_KEY,
);

export const isGeminiConfigured = Boolean(env.GEMINI_API_KEY);

if (env.NODE_ENV !== 'production') {
  if (!isSupabaseConfigured) {
    console.warn(
      '[env] Supabase is not configured yet. Copy server/.env.example to server/.env and add your keys.',
    );
  }
  if (!isGeminiConfigured) {
    console.warn('[env] GEMINI_API_KEY is missing. AI routes will use the fallback engine.');
  }
}
