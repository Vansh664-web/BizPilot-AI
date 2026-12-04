import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, MailCheck, ShieldCheck, Sparkles, User, Mail, Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell } from '@/pages/auth/auth-shell';
import { AuthField } from '@/pages/auth/auth-field';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { useResendCooldown } from '@/hooks/use-resend-cooldown';
import { emailDomainSuggestion, isValidEmail, normalizeEmail } from '@/lib/email';
import { cn } from '@/lib/utils';

function passwordScore(password: string) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-zA-Z]/.test(password) && /\d/.test(password)) score += 1;
  if (/[^a-zA-Z0-9]/.test(password)) score += 1;
  return Math.min(score, 4);
}

const STRENGTH = [
  { label: 'Too short', color: 'bg-destructive', text: 'text-destructive' },
  { label: 'Weak', color: 'bg-destructive', text: 'text-destructive' },
  { label: 'Fair', color: 'bg-warning', text: 'text-warning' },
  { label: 'Good', color: 'bg-info', text: 'text-info' },
  { label: 'Strong', color: 'bg-success', text: 'text-success' },
];

export function SignupPage() {
  const navigate = useNavigate();
  const { isSupabaseConfigured, isGuestModeAvailable, isLoading, signUp, signInAsGuest, resendConfirmation } = useAuth();
  const { remaining: resendCooldown, active: resendCooling, start: startResendCooldown } = useResendCooldown();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{ code?: string; message?: string; field?: string }>({});

  const strength = passwordScore(password);
  const strengthMeta = STRENGTH[strength];
  const confirmMismatch = confirm.length > 0 && password !== confirm;
  const normalizedEmail = normalizeEmail(email);
  const emailValid = isValidEmail(normalizedEmail);
  const emailSuggestion = emailDomainSuggestion(normalizedEmail);

  const validate = () => {
    const errors: Array<{ field: string; message: string }> = [];
    if (name.trim().length < 2) errors.push({ field: 'name', message: 'Enter your full name.' });
    if (!emailValid) {
      errors.push({ field: 'email', message: 'Enter a valid email address, like name@company.com.' });
    }
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      errors.push({ field: 'password', message: 'Use 8+ characters with at least one letter and one number.' });
    }
    if (password !== confirm) {
      errors.push({ field: 'confirmPassword', message: 'Passwords don’t match.' });
    }
    return errors;
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const errors = validate();
    if (errors.length) {
      const first = errors[0];
      setResult({ code: 'VALIDATION', message: first.message, field: first.field });
      const el = document.getElementById(`signup-${first.field}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSubmitting(true);
    setResult({});
    const outcome = await signUp({
      name: name.trim(),
      email: normalizedEmail,
      password,
    });
    setSubmitting(false);
    if (outcome.ok && outcome.needsEmailConfirmation) {
      setResult({
        code: 'EMAIL_CONFIRMATION',
        message: 'Check your inbox — click the link to confirm your account.',
      });
      return;
    }
    if (outcome.ok) {
      navigate('/app/dashboard', { replace: true });
      return;
    }
    setResult({ code: outcome.code, message: outcome.message, field: outcome.field });
  };

  if (isLoading) return null;

  if (result.code === 'EMAIL_CONFIRMATION') {
    const handleResend = async () => {
      if (resendCooling) return;
      startResendCooldown();
      setResending(true);
      setResendMsg(null);
      const out = await resendConfirmation(normalizedEmail);
      setResending(false);
      setResendMsg(out.message ?? (out.ok ? 'Confirmation email sent. Check spam too.' : 'Failed to resend.'));
    };
    return (
      <AuthShell title="Confirm your email" description="One last step before your workspace is ready.">
        <div className="flex flex-col items-center rounded-2xl border border-success/20 bg-success/5 px-6 py-8 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-success/10 text-success ring-1 ring-success/20">
            <MailCheck className="size-7" />
          </span>
          <h3 className="mt-4 font-heading text-lg font-semibold">Check your inbox</h3>
          <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-muted-foreground">
            We sent a confirmation link to <span className="font-medium text-foreground">{normalizedEmail}</span>.
            Click it to activate your account, then sign in.
          </p>
          <div className="mt-5 w-full space-y-2">
            <Button className="w-full" onClick={() => navigate('/login', { replace: true })}>
              Back to sign in <ArrowRight className="size-4" />
            </Button>
            <Button variant="outline" className="w-full" onClick={() => void handleResend()} disabled={resending || resendCooling}>
              {resendCooling ? `Resend available in ${resendCooldown}s` : resending ? 'Sending…' : 'Resend confirmation email'}
            </Button>
            {resendMsg && <p className="text-[11.5px] text-muted-foreground">{resendMsg}</p>}
          </div>
          <p className="mt-4 text-[11px] text-muted-foreground">
            Didn&apos;t get it? Check spam, and make sure this inbox exists — bounces hurt deliverability for everyone.
          </p>
        </div>
      </AuthShell>
    );
  }

  const serverError = result.field === 'form' ? result.message : null;
  const fieldErrors = {
    name: result.field === 'name' ? result.message : null,
    email: result.field === 'email' ? result.message : null,
    password: result.field === 'password' ? result.message : null,
    confirmPassword: result.field === 'confirmPassword' ? result.message : null,
  };

  return (
    <AuthShell
      title="Create your account"
      description="Two minutes to set up. Then your business numbers start working for you."
    >
      {!isSupabaseConfigured ? (
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-6 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="size-5" />
          </span>
          <p className="mt-3 text-[13px] font-semibold">Local developer preview is active</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
            Add Supabase keys to enable real accounts. Until then, explore the full app with a
            seeded demo workspace.
          </p>
          <Button
            size="sm"
            className="mt-4"
            onClick={() => void signInAsGuest().then((outcome) => {
              if (outcome.ok) navigate('/app/dashboard', { replace: true });
            })}
          >
            Open demo workspace
          </Button>
          <a href="?noGuest=1" className="mt-3 block text-[11px] text-muted-foreground underline-offset-2 hover:underline">
            Stay on this screen
          </a>
        </div>
      ) : (
        <>
          {isGuestModeAvailable && (
            <div className="mb-5 rounded-2xl border border-dashed border-primary/25 bg-primary/[0.04] p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold">Just exploring?</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">Open the seeded demo workspace instead.</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  onClick={() => void signInAsGuest().then((outcome) => {
                    if (outcome.ok) navigate('/app/dashboard', { replace: true });
                  })}
                >
                  Open demo
                </Button>
              </div>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            {serverError && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-destructive" role="alert">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <AuthField
              id="signup-name"
              label="Full name"
              type="text"
              value={name}
              onChange={setName}
              autoComplete="name"
              autoFocus
              icon={<User className="size-4" />}
              error={fieldErrors.name}
            />

            <AuthField
              id="signup-email"
              label="Email address"
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="email"
              icon={<Mail className="size-4" />}
              error={fieldErrors.email || (!emailValid && normalizedEmail ? 'Enter a valid email address, like name@company.com.' : null)}
              hint={!fieldErrors.email && emailSuggestion ? `Did you mean ${emailSuggestion}?` : undefined}
            />

            <AuthField
              id="signup-password"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              icon={<Lock className="size-4" />}
              error={fieldErrors.password}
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

            {password.length > 0 && (
              <div className="-mt-1 px-1">
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4].map((bar) => (
                    <span
                      key={bar}
                      className={cn(
                        'h-1 flex-1 rounded-full transition-all duration-300',
                        bar <= strength ? strengthMeta.color : 'bg-muted',
                      )}
                    />
                  ))}
                  <span className={cn('ml-1 w-12 text-right text-[10.5px] font-semibold', strengthMeta.text)}>
                    {strengthMeta.label}
                  </span>
                </div>
                <p className="mt-1.5 text-[10.5px] text-muted-foreground">
                  Add a number, a symbol, or more length to strengthen it.
                </p>
              </div>
            )}

            <AuthField
              id="signup-confirm"
              label="Confirm password"
              type={showPassword ? 'text' : 'password'}
              value={confirm}
              onChange={setConfirm}
              autoComplete="new-password"
              icon={<ShieldCheck className="size-4" />}
              error={fieldErrors.confirmPassword || (confirmMismatch ? 'Passwords don’t match yet.' : null)}
              hint={!confirmMismatch && confirm.length > 0 ? 'Passwords match.' : undefined}
            />

            <Button
              type="submit"
              className="h-11 w-full text-[14px] font-semibold shadow-lg shadow-primary/25"
              disabled={submitting}
            >
              {submitting ? (
                <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              ) : null}
              {submitting ? 'Creating account…' : 'Create account'}
              {!submitting && <ArrowRight className="size-4" />}
            </Button>

            <p className="text-center text-[10.5px] leading-relaxed text-muted-foreground">
              By creating an account you agree to keep your business data accurate and secure.
            </p>

            {import.meta.env.DEV && (
              <p className="rounded-lg border border-warning/20 bg-warning/5 px-3 py-2 text-center text-[10.5px] leading-relaxed text-muted-foreground">
                Local dev: use a test inbox you control (e.g. <span className="font-medium text-foreground">you+bizpilot@yourdomain.com</span>) — never a customer&apos;s address.
              </p>
            )}
          </form>
        </>
      )}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-primary underline-offset-4 transition-colors hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
