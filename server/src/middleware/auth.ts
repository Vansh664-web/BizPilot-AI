import type { RequestHandler } from 'express';
import { requireAdminClient, requireAnonClient } from '../lib/supabaseAdmin';
import type { MemberRole } from '../types';
import { AppError } from './error';
import { requireUuid } from './validate';

interface CachedMembership {
  role: MemberRole;
  expiresAt: number;
}

// Short TTL: a cached role must not keep a removed/demoted member authorised
// for long. Bounded cache prevents unbounded growth from arbitrary user IDs.
const MEMBERSHIP_TTL_MS = 10_000;
const MEMBERSHIP_CACHE_MAX = 5_000;
const membershipCache = new Map<string, CachedMembership>();

export function invalidateMembership(userId: string, businessId: string): void {
  membershipCache.delete(`${userId}:${businessId}`);
}

/** Verifies the Supabase access token and attaches req.auth. */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
    }

    const { data, error } = await requireAnonClient().auth.getUser(token);
    if (error || !data.user) {
      throw new AppError(401, 'INVALID_SESSION', 'Your session has expired. Please sign in again.');
    }

    req.auth = { userId: data.user.id, email: data.user.email ?? null };
    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Resolves the active business from the `x-business-id` header (or ?businessId=)
 * and verifies that the authenticated user is a member. Never trust a business_id
 * supplied in the request body.
 */
export const requireBusiness: RequestHandler = async (req, _res, next) => {
  try {
    if (!req.auth) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
    }

    const raw =
      req.header('x-business-id') ??
      (typeof req.query.businessId === 'string' ? req.query.businessId : undefined);

    if (!raw) {
      throw new AppError(400, 'BUSINESS_REQUIRED', 'Select a business before continuing.');
    }

    const businessId = requireUuid(raw, 'x-business-id');
    const cacheKey = `${req.auth.userId}:${businessId}`;
    const cached = membershipCache.get(cacheKey);

    let role: MemberRole;
    if (cached && cached.expiresAt > Date.now()) {
      role = cached.role;
    } else {
      const { data, error } = await requireAdminClient()
        .from('business_members')
        .select('role')
        .eq('business_id', businessId)
        .eq('user_id', req.auth.userId)
        .maybeSingle();

      if (error) {
        throw new AppError(500, 'MEMBERSHIP_LOOKUP_FAILED', 'Could not verify business access.');
      }
      if (!data) {
        throw new AppError(403, 'NOT_A_MEMBER', 'You do not have access to this business.');
      }

      role = data.role as MemberRole;
      if (membershipCache.size >= MEMBERSHIP_CACHE_MAX) {
        const oldest = membershipCache.keys().next().value;
        if (oldest) membershipCache.delete(oldest);
      }
      membershipCache.set(cacheKey, { role, expiresAt: Date.now() + MEMBERSHIP_TTL_MS });
    }

    req.ctx = { ...req.auth, businessId, role };
    next();
  } catch (err) {
    next(err);
  }
};

/** Use after requireBusiness. Throws if the caller's role is not allowed. */
export function requireRole(...roles: MemberRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.ctx) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.'));
      return;
    }
    if (!roles.includes(req.ctx.role)) {
      next(
        new AppError(
          403,
          'INSUFFICIENT_ROLE',
          'Your role does not allow this action. Ask an owner or admin.',
        ),
      );
      return;
    }
    next();
  };
}

/** Route helper: throws instead of returning undefined when middleware order is wrong. */
export function getContext(req: Express.Request): import('../types/context').RequestContext {
  if (!req.ctx) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  }
  return req.ctx;
}
