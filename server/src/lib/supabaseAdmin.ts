import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../env';
import { AppError } from '../middleware/error';

/**
 * Service-role client. Bypasses RLS — use only after the caller's membership
 * has been verified, and always scope queries by business_id explicitly.
 */
export const supabaseAdmin: SupabaseClient | null =
  env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

/** Anon client, used only to verify access tokens sent by the browser. */
export const supabaseAnon: SupabaseClient | null =
  env.SUPABASE_URL && env.SUPABASE_ANON_KEY
    ? createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

export function requireAdminClient(): SupabaseClient {
  if (!supabaseAdmin) {
    throw new AppError(
      503,
      'SUPABASE_NOT_CONFIGURED',
      'Supabase is not configured on the server. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.',
    );
  }
  return supabaseAdmin;
}

export function requireAnonClient(): SupabaseClient {
  if (!supabaseAnon) {
    throw new AppError(
      503,
      'SUPABASE_NOT_CONFIGURED',
      'Supabase is not configured on the server. Add SUPABASE_URL and SUPABASE_ANON_KEY to .env.',
    );
  }
  return supabaseAnon;
}
