import { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AuthShell } from '@/pages/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/hooks/use-auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SignupPage() {
  const navigate = useNavigate();
  const { isSupabaseConfigured, isGuestModeAvailable, isLoading, signUp, signInAsGuest } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [result, setResult] = useState<{ code?: string; message?: string; field?: string }>({});

  const showPwdToggle = () => (
    <button
      type="button"
      onClick={() => setShowPassword((v) => !v)}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
      aria-label={showPassword ? 'Hide password' : 'Show password'}
    >
      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
  );

  const validate = () => {
    const errors: Array<{ field: string; message: string }> = [];
    if (name.trim().length < 2) errors.push({ field: 'name', message: 'Enter your full name.' });
    if (!EMAIL_RE.test(email.trim().toLowerCase())) {
      errors.push({ field: 'email', message: 'Enter a valid email address.' });
    }
    if (password.length < 8) {
      errors.push({ field: 'password', message: 'Choose a password — 8+ characters, a letter and a number.' });
    }
    if (password !== confirm) {
      errors.push({ field: 'confirmPassword', message: 'Passwords don’t match.' });
    }
    return errors;
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const errors = validate();
    if (errors.length) {
      const first = errors[0];
      setResult({ code: 'VALIDATION', message: first.message, field: first.field });
      const el = document.getElementById(`signup-${first.field}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const outcome = await signUp({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
    });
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
      description="Two minutes. Then your business numbers start."
    >
      {isGuestModeAvailable && isSupabaseConfigured && (
        <Card className="mb-5 border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col items-center gap-2 p-5 text-center">
            <p className="text-[13px] font-semibold">Developer preview</p>
            <p className="text-[12px] text-muted-foreground">
              Skip signup and open BizPilot with a seeded demo workspace. No keys required.
            </p>
            <Button
              size="sm"
              className="mt-1"
              onClick={() => void signInAsGuest().then((outcome) => {
                if (outcome.ok) navigate('/app/dashboard', { replace: true });
              })}
            >
              Continue as guest
            </Button>
          </CardContent>
        </Card>
      )}
      {!isSupabaseConfigured ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-col items-center gap-2 p-6 text-center">
            <p className="text-[13px] font-semibold">Local developer preview is active</p>
            <p className="text-[12px] leading-relaxed text-muted-foreground">
              Add Supabase keys to enable real accounts. Until then, explore the full app with a
              seeded demo workspace — no signup needed.
            </p>
            <Button
              size="sm"
              className="mt-1"
              onClick={() => void signInAsGuest().then((outcome) => {
                if (outcome.ok) navigate('/app/dashboard', { replace: true });
              })}
            >
              Open demo workspace
            </Button>
            <a href="?noGuest=1" className="mt-1 text-[11px] text-muted-foreground underline-offset-2 hover:underline">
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
          {result.code === 'EMAIL_CONFIRMATION' && (
            <div className="rounded-lg border border-success/20 bg-success/10 px-3 py-2.5 text-[12.5px] leading-relaxed text-success">
              Check your inbox — click the link to confirm your account.
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="signup-name">Full name</Label>
            <Input
              id="signup-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              autoFocus
            />
            {fieldErrors.name && (
              <p className="text-xs text-destructive" role="alert">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="signup-email">Email address</Label>
            <Input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
            {fieldErrors.email && (
              <p className="text-xs text-destructive" role="alert">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="signup-password">Password</Label>
            <div className="relative">
              <Input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-9"
                autoComplete="new-password"
              />
              {showPwdToggle()}
            </div>
            <p className="text-[11px] text-muted-foreground">8+ characters, a letter and a number.</p>
            {fieldErrors.password && (
              <p className="text-xs text-destructive" role="alert">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="signup-confirm">Confirm password</Label>
            <Input
              id="signup-confirm"
              type={showPassword ? 'text' : 'password'}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="pr-9"
              autoComplete="new-password"
            />
            {fieldErrors.confirmPassword && (
              <p className="text-xs text-destructive" role="alert">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full">
            Create account
            <ArrowRight className="ml-2 size-4" />
          </Button>
        </form>
      )}

      <Separator className="my-6" />

      <p className="text-center text-sm">
        Already have an account?{' '}
        <a href="/login" className="font-medium text-primary underline-offset-2 hover:underline">
          Sign in
        </a>
      </p>
    </AuthShell>
  );
}
