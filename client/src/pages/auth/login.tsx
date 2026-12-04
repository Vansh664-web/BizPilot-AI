import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthShell } from '@/pages/auth/auth-shell';
import { AuthField } from '@/pages/auth/auth-field';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { useSound } from '@/hooks/use-sound';
import { useResendCooldown } from '@/hooks/use-resend-cooldown';
import { emailDomainSuggestion, isValidEmail, normalizeEmail } from '@/lib/email';
import { cn } from '@/lib/utils';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const autoGuestRef = useRef(false);
  const { isGuestModeAvailable, isLoading, signIn, signInAsGuest, resendConfirmation } = useAuth();
  const { play } = useSound();
  const { remaining: resendCooldown, active: resendCooling, start: startResendCooldown } = useResendCooldown();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{ code?: string; message?: string; field?: string } | null>(null);
  const [shake, setShake] = useState(false);

  const emailTrimmed = normalizeEmail(email);
  const emailValid = isValidEmail(emailTrimmed);
  const emailSuggestion = emailDomainSuggestion(emailTrimmed);

  const triggerShake = () => {
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!emailValid) {
      setResult({ code: 'INVALID_EMAIL', message: 'Enter a valid email address, like name@company.com.', field: 'email' });
      play('error');
      triggerShake();
      return;
    }
    setSubmitting(true);
    setResult(null);
    setResendMsg(null);
    const outcome = await signIn(emailTrimmed, password);
    setSubmitting(false);
    if (outcome.ok) {
      play('login');
      navigate('/app/dashboard', { replace: true });
      return;
    }
    setResult({ code: outcome.code, message: outcome.message, field: outcome.field });
    play('error');
    triggerShake();
  };

  const enterGuest = async () => {
    const outcome = await signInAsGuest();
    if (outcome.ok) {
      play('login');
      navigate('/app/dashboard', { replace: true });
    } else {
      setResult({ code: outcome.code, message: outcome.message });
      play('error');
    }
  };

  useEffect(() => {
    if (searchParams.get('guest') === '1' && isGuestModeAvailable && !autoGuestRef.current) {
      autoGuestRef.current = true;
      void enterGuest();
    }
  }, [searchParams, isGuestModeAvailable]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
    const params = new URLSearchParams(hash);
    const errDesc = params.get('error_description') || params.get('error');
    if (errDesc) {
      setResult({ code: params.get('error_code') ?? 'AUTH_CALLBACK_ERROR', message: decodeURIComponent(errDesc.replace(/\+/g, ' ')), field: 'form' });
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  if (isLoading) return null;

  const fieldError = (field: string) => (result?.field === field ? result.message : null);
  const formError = result?.field === 'form' ? result.message : (result && !result.field ? result.message : null);
  const canResend = result?.code === 'email_not_confirmed' || result?.code === 'EMAIL_NOT_CONFIRMED';
  const handleResend = async () => {
    if (!emailValid || resendCooling) return;
    startResendCooldown();
    setResending(true);
    setResendMsg(null);
    const out = await resendConfirmation(emailTrimmed);
    setResending(false);
    setResendMsg(out.message ?? (out.ok ? 'Confirmation email sent. Check spam too.' : 'Failed to resend.'));
  };

  return (
    <AuthShell title="Welcome back" description="Sign in to your workspace and pick up right where you left off.">
      <form onSubmit={onSubmit} className={cn('space-y-5', shake && 'animate-shake')} noValidate>
        {formError && (
          <div
            className="rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-destructive"
            role="alert"
          >
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              <span>{formError}</span>
            </div>
            {canResend && (
              <div className="mt-2 pl-6">
                <button
                  type="button"
                  className="text-[11.5px] font-medium underline underline-offset-2 hover:no-underline disabled:cursor-not-allowed disabled:opacity-60"
                  onClick={() => void handleResend()}
                  disabled={resending || resendCooling}
                >
                  {resendCooling
                    ? `Resend available in ${resendCooldown}s`
                    : resending
                      ? 'Sending confirmation…'
                      : 'Resend confirmation email'}
                </button>
                {resendMsg && <p className="mt-1 text-[11px] text-muted-foreground">{resendMsg}</p>}
              </div>
            )}
          </div>
        )}

        <AuthField
          id="login-email"
          label="Email address"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          autoFocus
          icon={<Mail className="size-4" />}
          error={fieldError('email') || (!emailValid && emailTrimmed ? 'Enter a valid email address, like name@company.com.' : null)}
          hint={!fieldError('email') && emailSuggestion ? `Did you mean ${emailSuggestion}?` : undefined}
        />

        <AuthField
          id="login-password"
          label="Password"
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          icon={<Lock className="size-4" />}
          error={fieldError('password')}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          }
        />

        <Button
          type="submit"
          className="h-11 w-full text-[14px] font-semibold shadow-lg shadow-primary/25"
          disabled={submitting}
        >
          {submitting ? (
            <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          ) : null}
          {submitting ? 'Signing in…' : 'Sign in'}
          {!submitting && <ArrowRight className="size-4" />}
        </Button>

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-muted-foreground/70">or</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        {isGuestModeAvailable ? (
          <div className="rounded-2xl border border-dashed border-primary/30 bg-primary/[0.04] p-4">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Sparkles className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">Explore the demo workspace</p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
                  Seeded with realistic Indian trade data. No keys or signup needed.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              className="mt-3 w-full"
              onClick={() => void enterGuest()}
            >
              <Zap className="size-4" /> Open demo
            </Button>
          </div>
        ) : null}

        <p className="text-center text-[11.5px] text-muted-foreground">
          Use the email and password linked to your BizPilot account.
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to BizPilot?{' '}
        <Link to="/signup" className="font-semibold text-primary underline-offset-4 transition-colors hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
