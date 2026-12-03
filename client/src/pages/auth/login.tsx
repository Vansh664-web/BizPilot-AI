import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthShell } from '@/pages/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { useSound } from '@/hooks/use-sound';
import { cn } from '@/lib/utils';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const autoGuestRef = useRef(false);
  const { isGuestModeAvailable, isLoading, signIn, signInAsGuest } = useAuth();
  const { play } = useSound();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ code?: string; message?: string; field?: string } | null>(null);
  const [shake, setShake] = useState(false);

  const emailTrimmed = email.trim();
  const emailValid = EMAIL_RE.test(emailTrimmed);

  const triggerShake = () => {
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!emailValid) {
      setResult({ code: 'INVALID_EMAIL', message: 'Enter a valid email address.', field: 'email' });
      play('error');
      triggerShake();
      return;
    }
    setSubmitting(true);
    setResult(null);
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

  if (isLoading) return null;

  const fieldError = (field: string) => (result?.field === field ? result.message : null);
  const formError = result?.field === 'form' ? result.message : (result && !result.field ? result.message : null);

  return (
    <AuthShell title="Welcome back" description="Sign in to manage your business, track performance, and get AI insights.">
      {isGuestModeAvailable && (
        <div className="mb-5 rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[13px] font-semibold text-foreground">Developer preview</p>
              <p className="mt-0.5 text-[12px] text-muted-foreground">Explore the full workspace with demo data — no keys needed.</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => void enterGuest()} className="shrink-0">
              Open demo
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={onSubmit} className={cn('space-y-5', shake && 'animate-shake')} noValidate>
        {formError && (
          <div className="rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-destructive" role="alert">
            {formError}
          </div>
        )}

        <FloatingField
          id="login-email"
          label="Email address"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          autoFocus
          icon={<Mail className="size-4" />}
          error={fieldError('email') || (!emailValid && emailTrimmed ? 'Enter a valid email address.' : null)}
        />

        <FloatingField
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
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          }
        />

        <Button type="submit" className="h-11 w-full text-[14px]" disabled={submitting}>
          {submitting ? <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : null}
          Sign in
          <ArrowRight className="size-4" />
        </Button>

        <p className="text-center text-[11.5px] text-muted-foreground">
          Email and password must match your account.
        </p>
      </form>

      <div className="mt-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-[11px] text-muted-foreground">or</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Need an account?{' '}
        <a href="/signup" className="font-medium text-primary underline-offset-4 transition-colors hover:underline">
          Sign up for BizPilot
        </a>
      </p>
    </AuthShell>
  );
}

function FloatingField({
  id, label, type, value, onChange, autoComplete, autoFocus, icon, error, trailing,
}: {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  autoFocus?: boolean;
  icon: React.ReactNode;
  error?: string | null;
  trailing?: React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  const active = focused || value.length > 0;
  return (
    <div className="space-y-1.5">
      <div
        className={cn(
          'relative rounded-xl border bg-card/50 transition-all duration-200',
          focused ? 'border-primary/50 ring-[3px] ring-ring/20 bg-card' : 'border-input hover:border-primary/25',
          error && 'border-destructive/50 ring-destructive/10',
        )}
      >
        <span className={cn('pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors', focused ? 'text-primary' : 'text-muted-foreground')}>
          {icon}
        </span>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          className={cn(
            'peer w-full bg-transparent px-10 pb-2.5 pt-5 text-sm text-foreground outline-none placeholder:text-transparent',
            trailing && 'pr-11',
          )}
          placeholder={label}
        />
        <label
          htmlFor={id}
          className={cn(
            'pointer-events-none absolute left-10 origin-left transition-all duration-200 text-muted-foreground',
            active ? 'top-2 translate-y-0 scale-[0.78] font-medium text-primary/90' : 'top-1/2 -translate-y-1/2 scale-100 text-sm',
          )}
        >
          {label}
        </label>
        {trailing}
      </div>
      {error && <p className="px-1 text-xs text-destructive" role="alert">{error}</p>}
    </div>
  );
}
