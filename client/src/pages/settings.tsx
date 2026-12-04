import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  Moon,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/layout/page-header';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/sonner';
import { apiFetch } from '@/lib/api';
import { useSound } from '@/hooks/use-sound';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';

interface BusinessProfile {
  id: string;
  name: string;
  business_type: string;
  currency: string;
  gstin: string | null;
  state: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  pincode: string | null;
  created_at: string;
  updated_at: string;
}

interface BusinessMember {
  role: 'owner' | 'admin' | 'accountant' | 'staff';
  user_id: string;
  email: string | null;
  full_name: string | null;
}

const STATES = [
  'Delhi', 'Maharashtra', 'Tamil Nadu', 'Karnataka', 'Gujarat', 'UP', 'West Bengal',
  'Telangana', 'Kerala', 'Andhra Pradesh', 'Rajasthan', 'Madhya Pradesh', 'Punjab',
  'Haryana', 'Odisha', 'Chhattisgarh', 'Jharkhand', 'Assam', 'Bihar', 'North East', 'Other',
];

export function SettingsPage() {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { enabled, volume, toggle, setVolume, play } = useSound();

  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Form state - separate from profile to avoid type spread issues
  const [formName, setFormName] = useState('');
  const [formBizType, setFormBizType] = useState('distributor');
  const [formGstin, setFormGstin] = useState('');
  const [formState, setFormState] = useState('');
  const [formAddress1, setFormAddress1] = useState('');
  const [formAddress2, setFormAddress2] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formPincode, setFormPincode] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [me] = await Promise.all([
        apiFetch<{
          data?: BusinessProfile;
          businesses?: Array<{
            id: string;
            name: string;
            business_type: string;
            currency: string;
            gstin?: string | null;
            state?: string | null;
            created_at?: string;
          }>;
        }>('/me'),
        // Team management is optional in this build; never block the profile form.
        apiFetch<{ data: BusinessMember[] }>('/business_members').catch(() => null),
      ]);

      const summary = me.businesses?.[0];
      const nextProfile: BusinessProfile | null = me.data ?? (summary
        ? {
            id: summary.id,
            name: summary.name,
            business_type: summary.business_type,
            currency: summary.currency,
            gstin: summary.gstin ?? null,
            state: summary.state ?? null,
            address_line1: null,
            address_line2: null,
            city: null,
            pincode: null,
            created_at: summary.created_at ?? new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
        : null);

      setProfile(nextProfile);
      if (nextProfile) {
        setFormName(nextProfile.name);
        setFormBizType(nextProfile.business_type);
        setFormGstin(nextProfile.gstin ?? '');
        setFormState(nextProfile.state ?? '');
        setFormAddress1(nextProfile.address_line1 ?? '');
        setFormAddress2(nextProfile.address_line2 ?? '');
        setFormCity(nextProfile.city ?? '');
        setFormPincode(nextProfile.pincode ?? '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load settings');
      toast.error('Could not load settings', { description: err instanceof Error ? err.message : '' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setLoading(true);
    apiFetch('/businesses', {
      method: 'PATCH',
      body: JSON.stringify({
        name: formName,
        businessType: formBizType,
        gstin: formGstin || null,
        state: formState || null,
        addressLine1: formAddress1 || null,
        addressLine2: formAddress2 || null,
        city: formCity || null,
        pincode: formPincode || null,
      }),
    })
      .then(() => {
        toast.success('Business profile updated');
        load();
      })
      .catch((err) => {
        toast.error('Could not update business profile', {
          description: err instanceof Error ? err.message : '',
        });
      })
      .finally(() => setLoading(false));
  };

  const confirmDelete = () => {
    if (!profile?.id) return;
    setLoading(true);
    apiFetch(`/businesses/${profile.id}`, { method: 'DELETE' })
      .then(() => {
        toast.success('Business deactivated');
        navigate('/');
        load();
      })
      .catch((err) => {
        toast.error('Could not deactivate business', {
          description: err instanceof Error ? err.message : '',
        });
      })
      .finally(() => setLoading(false));
  };

  if (loading && !profile) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="h-3 w-24 animate-pulse rounded bg-muted" />
          <div className="h-8 w-52 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-[420px] animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Business identity, appearance and interface preferences."
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate('/app/dashboard')}>
            <ArrowLeft className="size-4" /> Back to dashboard
          </Button>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p className="text-[12.5px] font-medium">Error: {error}</p>
        </div>
      )}

      {/* Appearance & sound */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border/70 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <Sun className="size-[18px]" />
            </span>
            <div>
              <h2 className="font-heading text-[15px] font-semibold">Appearance &amp; sound</h2>
              <p className="text-[11.5px] text-muted-foreground">Saved to this browser automatically.</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-7 p-6 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Theme</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {([
                { value: 'dark' as const, label: 'Obsidian', icon: Moon },
                { value: 'light' as const, label: 'Mint-white', icon: Sun },
              ]).map((option) => {
                const active = theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(option.value)}
                    className={cn(
                      'rounded-xl border p-2 text-left transition-all duration-200',
                      active
                        ? 'border-primary/50 bg-primary/5 ring-2 ring-primary/20'
                        : 'border-border hover:border-primary/30 hover:bg-muted/30',
                    )}
                  >
                    <span
                      className={cn(
                        'block h-14 w-full overflow-hidden rounded-lg border p-2',
                        option.value === 'dark'
                          ? 'border-white/10 bg-[#0a0f1e]'
                          : 'border-slate-200 bg-[#f4f6fb]',
                      )}
                    >
                      <span className="block h-2 w-10 rounded-full bg-primary/70" />
                      <span
                        className={cn(
                          'mt-1.5 block h-1.5 w-16 rounded-full',
                          option.value === 'dark' ? 'bg-white/20' : 'bg-slate-300',
                        )}
                      />
                      <span
                        className={cn(
                          'mt-1 block h-1.5 w-12 rounded-full',
                          option.value === 'dark' ? 'bg-white/10' : 'bg-slate-200',
                        )}
                      />
                    </span>
                    <span className="mt-2 flex items-center gap-1.5 px-0.5 text-[12px] font-medium">
                      {active && <Check className="size-3 text-primary" />}
                      <option.icon className="size-3.5 text-muted-foreground" />
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Interface sounds
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label="Toggle interface sounds"
                onClick={() => {
                  toggle();
                  if (!enabled) play('notification');
                }}
                className={cn(
                  'relative h-6 w-11 rounded-full transition-colors duration-200',
                  enabled ? 'bg-primary' : 'bg-muted',
                )}
              >
                <span
                  className={cn(
                    'absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200',
                    enabled ? 'translate-x-[22px]' : 'translate-x-0.5',
                  )}
                />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <span className="text-muted-foreground">
                {enabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round(volume * 100)}
                disabled={!enabled}
                onChange={(e) => setVolume(Number(e.target.value) / 100)}
                aria-label="Interface sound volume"
                className="h-1.5 w-full cursor-pointer accent-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
              />
              <span className="w-9 text-right text-[11px] font-medium text-muted-foreground num">
                {Math.round(volume * 100)}%
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              disabled={!enabled}
              onClick={() => play('notification')}
            >
              <Volume2 className="size-3.5" /> Play test sound
            </Button>
            <p className="mt-2.5 text-[11px] leading-relaxed text-muted-foreground">
              Off by default. Tones are generated in-browser — no audio files are downloaded.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Business profile */}
      <Card>
        <CardHeader className="border-b border-border/70 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <Building2 className="size-[18px]" />
            </span>
            <div>
              <h2 className="font-heading text-[15px] font-semibold">Business profile</h2>
              <p className="text-[11.5px] text-muted-foreground">Used on invoices, reports and GST filings.</p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          {profile ? (
            <form onSubmit={saveProfile} className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="biz-name">Business Name <span className="text-destructive">*</span></Label>
                  <Input
                    id="biz-name"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="biz-type">Business Type <span className="text-destructive">*</span></Label>
                  <Select value={formBizType} onValueChange={(v) => setFormBizType(v)}>
                    <SelectTrigger id="biz-type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="shop">Shop</SelectItem>
                      <SelectItem value="wholesaler">Wholesaler</SelectItem>
                      <SelectItem value="manufacturer">Manufacturer</SelectItem>
                      <SelectItem value="distributor">Distributor</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="biz-gstin">GSTIN <span className="text-destructive">*</span></Label>
                  <Input
                    id="biz-gstin"
                    value={formGstin}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormGstin(e.target.value)}
                    placeholder="07ABCDE1234F1Z5"
                    maxLength={15}
                    onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                      const input = e.target as HTMLInputElement;
                      if (input.value.length >= 15 && !['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
                    }}
                  />
                  <p className="text-[10.5px] text-muted-foreground">Indian GSTIN format: 07ABCDE1234F1Z5</p>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="biz-state">State <span className="text-destructive">*</span></Label>
                  <Select
                    value={formState || undefined}
                    onValueChange={(v) => setFormState(v === 'none' ? '' : v)}
                  >
                    <SelectTrigger id="biz-state"><SelectValue placeholder="Select state" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Not set</SelectItem>
                      {STATES.map((state) => (
                        <SelectItem key={state} value={state}>{state}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="biz-addr1">Address Line 1</Label>
                  <Input
                    id="biz-addr1"
                    value={formAddress1}
                    onChange={(e) => setFormAddress1(e.target.value)}
                    placeholder="Street address"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="biz-addr2">Address Line 2</Label>
                  <Input
                    id="biz-addr2"
                    value={formAddress2}
                    onChange={(e) => setFormAddress2(e.target.value)}
                    placeholder="Suite, floor, building"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="biz-city">City</Label>
                  <Input
                    id="biz-city"
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    placeholder="City"
                  />
                </div>
              </div>

              <div className="grid max-w-[220px] gap-1.5">
                <Label htmlFor="biz-pin">Pincode</Label>
                <Input
                  id="biz-pin"
                  value={formPincode}
                  onChange={(e) => setFormPincode(e.target.value)}
                  placeholder="110001"
                  maxLength={6}
                  inputMode="numeric"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-5">
                <p className="text-[11px] text-muted-foreground">Changes apply to new invoices immediately.</p>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Saving…' : 'Save changes'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/10 px-6 py-12 text-center">
              <Building2 className="size-8 text-muted-foreground/60" />
              <p className="mt-3 font-heading text-base font-semibold">No business profile found</p>
              <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
                Create your first business from the dashboard to unlock billing and reports.
              </p>
              <Button variant="outline" className="mt-5" onClick={() => navigate('/app/dashboard')}>
                Go to dashboard
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Danger zone */}
      <Card className="border-destructive/25">
        <CardHeader className="border-b border-destructive/15 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-destructive/10 text-destructive">
              <AlertTriangle className="size-[18px]" />
            </span>
            <div>
              <h2 className="font-heading text-[15px] font-semibold text-destructive">Danger zone</h2>
              <p className="text-[11.5px] text-muted-foreground">This action affects every member of the workspace.</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {showDeleteConfirm && profile ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
              <p className="text-[12.5px] font-medium leading-relaxed text-destructive">
                Are you sure you want to deactivate &ldquo;{profile.name}&rdquo;? This will revoke access for all
                members and reset the default business.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>Cancel</Button>
                <Button variant="destructive" disabled={loading} onClick={confirmDelete}>
                  {loading ? 'Deactivating…' : 'Deactivate business'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                Deactivating removes access for all members and resets the default business.
              </p>
              <Button
                variant="outline"
                className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setShowDeleteConfirm(true)}
              >
                Deactivate business
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default SettingsPage;
