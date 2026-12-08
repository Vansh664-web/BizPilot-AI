import { useId, useState } from 'react';
import { ArrowRight, Building2, Factory, Store, Tag, Truck, Check, type LucideIcon } from 'lucide-react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthShell } from '@/pages/auth/auth-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';

const BUSINESS_TYPES = [
  { value: 'shop', label: 'Shop', description: 'Small storefront — retail, everyday supply', icon: Store },
  { value: 'wholesaler', label: 'Wholesaler', description: 'Sell in bulk to stores or other traders', icon: Building2 },
  {
    value: 'manufacturer',
    label: 'Manufacturer',
    description: 'Small factory turning raw material into goods',
    icon: Factory,
  },
  { value: 'distributor', label: 'Distributor', description: 'Move goods from suppliers to sellers', icon: Truck },
  { value: 'other', label: 'Other', description: 'Something else — we’ll adapt', icon: Store },
];

const GSTIN_RE = /^\d{2}[A-Z]{3}\d{4}[A-Z0-9]{3}[A-Z0-9]$/;

function isValidGstin(value: string): boolean {
  return value.trim().length === 0 || GSTIN_RE.test(value.trim().toUpperCase());
}

export function OnboardingPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isLoading, session, businesses, isSupabaseConfigured, setActiveBusinessId, createBusiness } =
    useAuth();
  const nameId = useId();
  const gstinId = useId();
  const stateId = useId();

  const isSecondBusiness = businesses.length > 0;
  const initialType = businesses[0]?.business_type ?? 'shop';

  // All hooks must run before the navigation guards below — otherwise React
  // sees a different hook order when the session resolves.
  const [name, setName] = useState('');
  const [businessType, setBusinessType] = useState<string>(initialType);
  const [gstin, setGstin] = useState('');
  const [state, setState] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{ code?: string; message?: string }>({});

  // Onboarding requires a live session and applies to the first or any new business.
  if (!session) return <Navigate to="/login" replace />;
  if (isSecondBusiness && !searchParams.get('new')) {
    return <Navigate to="/app/dashboard" replace />;
  }

  const trimmedName = name.trim();
  const errors: Array<{ field: string; message: string }> = [];
  if (trimmedName.length < 2) errors.push({ field: 'name', message: 'Business name must have at least 2 characters.' });
  if (!isValidGstin(gstin)) errors.push({ field: 'gstin', message: 'GSTIN should be 15 characters (e.g. 07ABCDE1234F1Z5).' });
  const fieldErrors = {
    name: submitted ? errors.find((e) => e.field === 'name')?.message ?? null : null,
    gstin: submitted ? errors.find((e) => e.field === 'gstin')?.message ?? null : null,
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (errors.length || submitting) return;
    setSubmitting(true);
    setResult({});
    const created = await createBusiness({
      name: trimmedName,
      businessType,
      gstin: gstin.trim() || undefined,
      state: state.trim() || undefined,
    });
    setSubmitting(false);
    if (!created.ok || !created.id) {
      setResult({ code: created.code, message: created.message ?? 'Something went wrong. Please try again.' });
      return;
    }
    setActiveBusinessId(created.id);
    navigate('/app/dashboard', { replace: true });
  };

  if (isLoading) return null;

  return (
    <AuthShell
      title="Business setup"
      description="Give your shop a name — the data you've been collecting waits here."
    >
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
          <div>
            <CardTitle className="text-[15px]">About your business</CardTitle>
            <CardDescription className="mt-0.5">All fields optional unless noted.</CardDescription>
          </div>
          {isSecondBusiness && (
            <Badge variant="outline" className="shrink-0">
              New business
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-5 pt-1">
          <form onSubmit={onSubmit} className="space-y-5">
            <div className="grid gap-1.5">
              <Label htmlFor={nameId}>Business name</Label>
              <Input
                id={nameId}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sharma Traders"
                autoComplete="organization"
                autoFocus
              />
              {fieldErrors.name && (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label>Business type</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {BUSINESS_TYPES.map((type) => {
                  const Icon: LucideIcon = type.icon;
                  return (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => setBusinessType(type.value)}
                      aria-pressed={businessType === type.value}
                      className={cn(
                        'relative flex items-start gap-2 rounded-lg border p-3 text-left transition-colors',
                        businessType === type.value
                          ? 'border-primary bg-primary/5'
                          : 'border-border hover:border-muted-foreground/40 hover:bg-muted/30',
                      )}
                    >
                      <Icon className={cn('mt-0.5 size-4 shrink-0', businessType === type.value ? 'text-primary-2' : 'text-muted-foreground')} />
                      <span className="flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-foreground">{type.label}</span>
                          {businessType === type.value && <Check className="size-4 text-primary-2" />}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                          {type.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor={gstinId} className="flex items-center gap-2">
                <Tag className="size-3" />
                GSTIN
                <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id={gstinId}
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="e.g. 07ABCDE1234F1Z5"
              />
              {fieldErrors.gstin && (
                <p className="text-xs text-destructive" role="alert">
                  {fieldErrors.gstin}
                </p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor={stateId}>State</Label>
              <Input
                id={stateId}
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="e.g. Maharashtra"
              />
            </div>

            {result.message && !result.code && (
              <div className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-[12.5px] leading-relaxed text-destructive">
                {result.message}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={submitting || errors.length > 0}>
              Start your workspace
              <ArrowRight className="ml-2 size-4" />
            </Button>
          </form>
        </CardContent>
      </Card>

      {!isSupabaseConfigured && (
        <p className="mt-4 text-[11.5px] text-destructive">
          Supabase is not configured yet — start after you add your keys.
        </p>
      )}
      <p className="mt-6 text-[10.5px] leading-relaxed text-muted-foreground/60">
        After you create the business, every sale, purchase and expense is logged here. You can
        change the name or type later — nothing depends on it except the address on your invoice.
      </p>
    </AuthShell>
  );
}
