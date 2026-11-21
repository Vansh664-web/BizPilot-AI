import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthShell } from '@/pages/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useAuth, type AuthErrorField } from '@/hooks/use-auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim().toLowerCase());
}

function formErrorMessage(code?: string): string | null {
  switch (code) {
    case 'INVALID_CREDENTIALS':
      return 'The email or password you entered is incorrect. Try again.';
    case 'INVALID_EMAIL':
      return 'Enter a valid email address.';
    default:
      return code ? 'Something went wrong. Please try again.' : null;
  }
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const autoGuestRef = useRef(false);
  const { isSupabaseConfigured, isGuestModeAvailable, isLoading, signIn, signInAsGuest } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ code?: string; message?: string; field?: AuthErrorField } | null>(null);

  const emailTrimmed = email.trim();
  const serverError = result?.field === 'form' ? result.message : null;
  const fieldErrors = {
    email: result?.field === 'email' ? result.message : (!EMAIL_RE.test(emailTrimmed) && emailTrimmed ? 'Enter a valid email address.' : null),
    password: result?.field === 'password' ? result.message : (password.length < 8 && password ? 'Password must be at least 8 characters.' : null),
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || !isValidEmail(emailTrimmed)) {
      if (!isValidEmail(emailTrimmed) && !result?.message) {
        setResult({ code: 'INVALID_EMAIL', message: 'Enter a valid email address.', field: 'email' });
      }
      return;
    }
    setSubmitting(true);
    setResult({});
    const outcome = await signIn(emailTrimmed, password);
    setSubmitting(false);
    if (outcome.ok) {
      navigate('/app/dashboard', { replace: true });
      return;
    }
    setResult({ code: outcome.code, message: outcome.message, field: outcome.field });
  };

  const enterGuest = async () => {
    const outcome = await signInAsGuest();
    if (outcome.ok) navigate('/app/dashboard', { replace: true });
    else setResult({ code: outcome.code, message: outcome.message });
  };

  // Developer shortcut: /login?guest=1 enters the guest preview immediately.
  useEffect(() => {
    if (
      searchParams.get('guest') === '1' &&
      isGuestModeAvailable &&
      !autoGuestRef.current
    ) {
      autoGuestRef.current = true;
      void enterGuest();
    }
  }, [searchParams, isGuestModeAvailable, enterGuest]);

  if (isLoading) return null;

  return (
    <AuthShell title="Sign in to BizPilot" description="Email and password only. No ads, no tracking.">
      {isGuestModeAvailable && isSupabaseConfigured && (
        <Card className="mb-5 border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col items-center gap-2 p-5 text-center">
            <p className="text-[13px] font-semibold">Developer preview</p>
            <p className="text-[12px] text-muted-foreground">
              Open the full workspace with seeded demo data. No keys, no signup. Changes reset on refresh.
            </p>
            <Button size="sm" className="mt-1" onClick={() => void enterGuest()}>
              Continue as guest
            </Button>
          </CardContent>
        </Card>
      )}
      {!isSupabaseConfigured ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col items-center gap-2 p-6 text-center">
            <p className="text-[13px] font-semibold">You’re in local developer preview</p>
            <p className="text-[12px] leading-relaxed text-muted-foreground">
              Supabase keys aren’t configured, so real accounts are unavailable. Open the seeded
              workspace now — add your keys to <code>client/.env</code> and <code>server/.env</code>{' '}
              whenever you want real sign-in.
            </p>
            <Button size="sm" className="mt-1" onClick={() => void enterGuest()}>
              Open demo workspace
            </Button>
            <a
              href="?noGuest=1"
              className="mt-1 text-[11px] text-muted-foreground underline-offset-2 hover:underline"
            >
              Stay on this screen
            </a>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={onSubmit} className="mt-6 grid gap-5" noValidate>
          {serverError && (
            <div className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-[12.5px] leading-relaxed text-destructive">
              {serverError}
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="login-email">Email address</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                <Mail className="size-4" />
              </span>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
                autoComplete="email"
                autoFocus
              />
            </div>
            {fieldErrors.email && (
              <p className="text-xs text-destructive" role="alert">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="login-password">Password</Label>
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                <Lock className="size-4" />
              </span>
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9 pr-9"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="text-xs text-destructive" role="alert">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? <span className="size-4 animate-pulse rounded bg-primary-foreground/20" /> : null}
            Sign in
            <ArrowRight className="ml-2 size-4" />
          </Button>

          <p className="text-center text-[11.5px] text-muted-foreground">
            {formErrorMessage(result?.code) ?? 'Email and password must match your account.'}
          </p>
        </form>
      )}

      <Separator className="my-6" />

      <p className="text-center text-sm">
        Need an account?{' '}
        <a
          href="/signup"
          className="font-medium text-primary underline-offset-2 hover:underline"
        >
          Sign up for BizPilot
        </a>
      </p>
    </AuthShell>
  );
}
