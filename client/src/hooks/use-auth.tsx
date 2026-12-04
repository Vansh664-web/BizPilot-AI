import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, type Session } from '@/lib/supabase';
import { apiFetch, setApiAuth } from '@/lib/api';
import { normalizeEmail } from '@/lib/email';
import {
  getGuestBusiness,
  guestSession,
  isGuestModeAvailable,
  isGuestSession,
  setActiveGuestAccount,
  setGuestSession,
} from '@/lib/dev-guest';
import { Skeleton } from '@/components/ui/skeleton';

export interface BusinessSummary {
  id: string;
  name: string;
  business_type: string;
  currency: string;
  gstin?: string | null;
  state?: string | null;
  created_at: string;
}

export interface WorkspaceUser {
  id: string;
  email: string | null;
}

export interface WorkspaceResponse {
  user: WorkspaceUser;
  businesses: BusinessSummary[];
}

export type AuthErrorField = 'form' | 'name' | 'email' | 'password' | 'confirmPassword' | 'gstin';

export interface LoginResult {
  ok: boolean;
  code?: string;
  message?: string;
  field?: AuthErrorField;
}

export interface SignupResult {
  ok: boolean;
  code?: string;
  message?: string;
  field?: AuthErrorField;
  needsEmailConfirmation?: boolean;
}

export interface CreateBusinessResult {
  ok: boolean;
  id?: string;
  name?: string;
  businessType?: string;
  code?: string;
  message?: string;
}

export interface AuthContextValue {
  isSupabaseConfigured: boolean;
  isGuestModeAvailable: boolean;
  isGuest: boolean;
  isLoading: boolean;
  session: Session | null;
  user: WorkspaceUser | null;
  businesses: BusinessSummary[];
  activeBusinessId: string | null;
  activeBusiness: BusinessSummary | null;
  setActiveBusinessId: (id: string) => void;
  refreshWorkspace: () => Promise<BusinessSummary[]>;
  createBusiness: (input: {
    name: string;
    businessType: string;
    gstin?: string;
    state?: string;
  }) => Promise<CreateBusinessResult>;
  signIn: (email: string, password: string) => Promise<LoginResult>;
  signUp: (args: { name: string; email: string; password: string }) => Promise<SignupResult>;
  signInAsGuest: () => Promise<LoginResult>;
  resendConfirmation: (email: string) => Promise<{ ok: boolean; message?: string }>;
  signOut: () => Promise<void>;
}

const ACTIVE_BUSINESS_KEY = 'bizpilot:active-business';

function readStoredBusinessId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_BUSINESS_KEY);
  } catch {
    return null;
  }
}

function writeStoredBusinessId(id: string | null): void {
  try {
    if (id) window.localStorage.setItem(ACTIVE_BUSINESS_KEY, id);
    else window.localStorage.removeItem(ACTIVE_BUSINESS_KEY);
  } catch {
    // Storage unavailable in some contexts; the UI still works with session-default.
  }
}

function mapError(error: { code?: string; message?: string; hint?: string }, fallback: string) {
  const code = error.code;
  const message = error.message ?? fallback;
  if (!code) {
    return { code: 'AUTH_FAILED', message };
  }
  return { code, message };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [businesses, setBusinesses] = useState<BusinessSummary[]>([]);
  const [activeBusinessId, setActiveBusinessIdState] = useState<string | null>(readStoredBusinessId);
  const [isGuest, setIsGuest] = useState(isGuestSession);
  const autoGuestStarted = useRef(false);
  const autoPreviewStarted = useRef(false);

  const refreshWorkspace = useCallback(async (): Promise<BusinessSummary[]> => {
    setLoading(true);
    if (isGuestSession()) {
      const gSession = guestSession() as unknown as Session;
      setSession(gSession);
      setBusinesses([getGuestBusiness() as BusinessSummary]);
      setIsGuest(true);
      setLoading(false);
      return [getGuestBusiness() as BusinessSummary];
    }
    const supabaseSession = (await supabase?.auth.getSession().catch(() => null))?.data.session ?? null;

    // Guest mode may have been activated while getSession() was in flight.
    if (isGuestSession()) {
      const gSession = guestSession() as unknown as Session;
      setSession(gSession);
      setBusinesses([getGuestBusiness() as BusinessSummary]);
      setIsGuest(true);
      setLoading(false);
      return [getGuestBusiness() as BusinessSummary];
    }

    // React state has not flushed yet, so the normal effect that syncs the API
    // client would still send the OLD token. Set it synchronously before /me.
    setApiAuth({
      accessToken: supabaseSession?.access_token ?? null,
      businessId: readStoredBusinessId(),
    });
    setSession(supabaseSession);

    let loaded: BusinessSummary[] = [];
    if (supabaseSession) {
      try {
        const workspace = await apiFetch<WorkspaceResponse>('/me');
        loaded = workspace.businesses ?? [];
      } catch (err) {
        const e = err as { status?: number; code?: string };
        const backendDown = e?.status === 0 || e?.code === 'NETWORK_ERROR' || e?.code === 'INVALID_RESPONSE';
        if (backendDown) {
          console.error('[auth] Backend unavailable while refreshing workspace', e);
        }
        // Never silently drop a real authenticated session into guest/demo mode.
        loaded = [];
      }
    }
    setBusinesses(loaded);
    setLoading(false);
    return loaded;
  }, []);

  // Keep the module-level API client (Authorization + x-business-id) in sync.
  useEffect(() => {
    setApiAuth({ accessToken: session?.access_token ?? null, businessId: activeBusinessId });
  }, [session, activeBusinessId]);

  // Restore the session on mount and follow every auth state change.
  useEffect(() => {
    void refreshWorkspace();
    let unsubscribe: (() => void) | undefined;
    if (supabase) {
      const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
        setSession(nextSession);
        void refreshWorkspace().then((biz) => {
          if (event === 'SIGNED_IN' && nextSession) {
            const path = window.location.pathname;
            if (['/', '/login', '/signup'].includes(path)) {
              navigate(biz.length > 0 ? '/app/dashboard' : '/onboarding', { replace: true });
            }
          }
        });
      });
      unsubscribe = data.subscription.unsubscribe;
    }
    return () => unsubscribe?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-sync active business choice whenever the list loads.
  useEffect(() => {
    if (businesses.length > 0) {
      if (activeBusinessId && businesses.some((b) => b.id === activeBusinessId)) {
        writeStoredBusinessId(activeBusinessId);
      } else {
        setActiveBusinessIdState(businesses[0].id);
      }
    }
  }, [businesses, activeBusinessId]);

  const setActiveBusinessId = useCallback((id: string) => {
    if (!id) return;
    setActiveBusinessIdState(id);
    writeStoredBusinessId(id);
  }, []);

  const DEMO_ACCOUNTS: Record<string, string> = {
    'demo@bizpilot.ai': 'Demo@12345',
    'user@bizpilot.ai': 'User@12345',
  };

  const signIn = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      const normalizedEmail = normalizeEmail(email);
      // Local-dev demo shortcut only. Real accounts always go through Supabase.
      const expectedPassword = isGuestModeAvailable() ? DEMO_ACCOUNTS[normalizedEmail] : undefined;
      if (expectedPassword && password === expectedPassword) {
        setActiveGuestAccount(normalizedEmail === 'user@bizpilot.ai' ? 'user' : 'demo');
        const guestBiz = getGuestBusiness();
        setGuestSession(true);
        setIsGuest(true);
        setSession(guestSession() as unknown as Session);
        setBusinesses([guestBiz as BusinessSummary]);
        setActiveBusinessIdState(guestBiz.id);
        writeStoredBusinessId(guestBiz.id);
        setApiAuth({ accessToken: 'dev-guest-token', businessId: guestBiz.id });
        setLoading(false);
        return { ok: true };
      }
      if (!supabase) return { ok: false, message: 'Supabase is not configured.' };
      const { data, error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      if (error) {
        const mapped = mapError(error, 'Something went wrong. Please try again.');
        const code = mapped.code;
        const message =
          code === 'invalid_credentials' || code === 'INVALID_CREDENTIALS'
            ? 'The email or password you entered is incorrect.'
            : code === 'email_not_confirmed' || code === 'EMAIL_NOT_CONFIRMED'
              ? 'Confirm your email address before signing in — check your inbox for the confirmation link.'
              : mapped.message;
        return { ok: false, code, message, field: 'form' };
      }
      await refreshWorkspace();
      void data.user;
      return { ok: true };
    },
    [refreshWorkspace, isGuestModeAvailable],
  );

  const signUp = useCallback(
    async (args: { name: string; email: string; password: string }): Promise<SignupResult> => {
      if (!supabase) return { ok: false, message: 'Supabase is not configured.' };
      const { data, error } = await supabase.auth.signUp({
        email: normalizeEmail(args.email),
        password: args.password,
        options: {
          data: { full_name: args.name },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });
      if (error) {
        const mapped = mapError(error, 'Could not create your account.');
        if (mapped.code === 'user_already_exists' || mapped.code === 'USER_EXISTS') {
          return {
            ok: false,
            code: mapped.code,
            message: 'An account with this email already exists. Sign in instead.',
            field: 'email',
          };
        }
        if (mapped.code === 'password_weak' || mapped.code === 'PASSWORD_WEAK') {
          return {
            ok: false,
            code: mapped.code,
            message: 'Your password is too easy to guess. Use at least 8 characters.',
            field: 'password',
          };
        }
        return { ok: false, code: mapped.code, message: mapped.message, field: 'form' };
      }
      await refreshWorkspace();
      return { ok: true, needsEmailConfirmation: !data.session };
    },
    [refreshWorkspace],
  );

  const createBusiness = useCallback(
    async (input: {
      name: string;
      businessType: string;
      gstin?: string;
      state?: string;
    }): Promise<CreateBusinessResult> => {
      try {
        const created = await apiFetch<{ id: string; name: string; businessType: string }>(
          '/businesses',
          {
            method: 'POST',
            body: JSON.stringify({
              name: input.name,
              businessType: input.businessType,
              gstin: input.gstin || undefined,
              state: input.state || undefined,
            }),
          },
        );
        setBusinesses((list) =>
          list.some((b) => b.id === created.id)
            ? list
            : [
                ...list,
                {
                  id: created.id,
                  name: created.name,
                  business_type: created.businessType,
                  currency: 'INR',
                  gstin: undefined,
                  state: undefined,
                  created_at: new Date().toISOString(),
                },
              ],
        );
        return { ok: true, id: created.id, name: created.name, businessType: created.businessType };
      } catch (error) {
        const e = error as { code: string; message: string };
        return { ok: false, code: e.code, message: e.message };
      }
    },
    [],
  );

  const signInAsGuest = useCallback(async (): Promise<LoginResult> => {
    if (!isGuestModeAvailable()) {
      return { ok: false, code: 'GUEST_MODE_UNAVAILABLE', message: 'Guest mode is only available in local development.' };
    }
    setActiveGuestAccount('demo');
    const guestBiz = getGuestBusiness();
    setGuestSession(true);
    setIsGuest(true);
    setSession(guestSession() as unknown as Session);
    setBusinesses([guestBiz as BusinessSummary]);
    setActiveBusinessIdState(getGuestBusiness().id);
    writeStoredBusinessId(getGuestBusiness().id);
    setApiAuth({ accessToken: 'dev-guest-token', businessId: getGuestBusiness().id });
    setLoading(false);
    return { ok: true };
  }, []);

  const resendConfirmation = useCallback(async (email: string): Promise<{ ok: boolean; message?: string }> => {
    if (!supabase) return { ok: false, message: 'Supabase is not configured.' };
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: normalizeEmail(email),
      options: { emailRedirectTo: `${window.location.origin}/login` },
    });
    if (error) return { ok: false, message: error.message || 'Could not resend confirmation email.' };
    return { ok: true, message: 'Confirmation email sent. Check your inbox and spam folder.' };
  }, []);

  const signOut = useCallback(async () => {
    if (isGuestSession()) {
      setGuestSession(false);
      setIsGuest(false);
    }
    if (supabase) await supabase.auth.signOut().catch(() => null);
    setSession(null);
    setBusinesses([]);
    writeStoredBusinessId(null);
    setApiAuth({ accessToken: null, businessId: null });
  }, []);

  // Developer shortcut: ?guest=1 on any local URL opens the preview workspace.
  useEffect(() => {
    if (autoGuestStarted.current || isGuestSession()) return;
    if (new URLSearchParams(window.location.search).get('guest') !== '1') return;
    if (!isGuestModeAvailable()) return;
    autoGuestStarted.current = true;
    void signInAsGuest();
  }, [signInAsGuest]);

  /**
   * No Supabase keys yet? In local development, skip the dead-end sign-in
   * screen and open the seeded developer workspace automatically. This runs
   * once per page load; signing out returns to a working login screen.
   */
  useEffect(() => {
    if (isLoading || autoPreviewStarted.current) return;
    if (supabase || session || isGuestSession()) return;
    if (!isGuestModeAvailable()) return;
    if (new URLSearchParams(window.location.search).get('noGuest') === '1') return;
    autoPreviewStarted.current = true;
    void signInAsGuest().then((result) => {
      if (result.ok && ['/', '/login', '/signup'].includes(window.location.pathname)) {
        navigate('/app/dashboard', { replace: true });
      }
    });
  }, [isLoading, session, supabase, signInAsGuest, navigate]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isSupabaseConfigured: Boolean(supabase),
      isGuestModeAvailable: isGuestModeAvailable(),
      isGuest,
      isLoading,
      session,
      user: session ? { id: session.user.id, email: session.user.email ?? null } : null,
      businesses,
      activeBusinessId: businesses.length ? activeBusinessId : null,
      activeBusiness:
        businesses.find((b) => b.id === activeBusinessId) ?? (businesses[0] ?? null),
      setActiveBusinessId,
      refreshWorkspace,
      createBusiness,
      signIn,
      signUp,
      signInAsGuest,
      resendConfirmation,
      signOut,
    }),
    [
      isLoading,
      isGuest,
      session,
      businesses,
      activeBusinessId,
      setActiveBusinessId,
      refreshWorkspace,
      createBusiness,
      signIn,
      signUp,
      signInAsGuest,
      resendConfirmation,
      signOut,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {isLoading ? (
        <div className="grid min-h-dvh place-items-center bg-background px-6">
          <div className="w-full max-w-sm space-y-4">
            <Skeleton className="mx-auto size-10 rounded-xl" />
            <Skeleton className="mx-auto h-4 w-40" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
