import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AuthFieldProps {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  icon: React.ReactNode;
  autoComplete?: string;
  autoFocus?: boolean;
  error?: string | null;
  hint?: string;
  trailing?: React.ReactNode;
}

/**
 * AuthField — floating-label input with icon, inline error and full a11y wiring.
 * Used by both login and signup so the auth flows stay visually identical.
 */
export function AuthField({
  id,
  label,
  type,
  value,
  onChange,
  icon,
  autoComplete,
  autoFocus,
  error,
  hint,
  trailing,
}: AuthFieldProps) {
  const [focused, setFocused] = useState(false);
  const active = focused || value.length > 0;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className="space-y-1.5">
      <div
        className={cn(
          'group relative rounded-lg border bg-surface-input transition-all duration-200',
          focused
            ? 'border-primary-2/60 bg-surface-input ring-[3px] ring-ring/25 shadow-[0_0_24px_-10px_var(--primary-2)]'
            : 'border-input hover:border-primary/40',
          error && 'border-destructive/60 ring-2 ring-destructive/10',
        )}
      >
        <span
          className={cn(
            'pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors duration-200',
            focused ? 'text-primary-2' : 'text-muted-foreground group-hover:text-foreground/70',
          )}
        >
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
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'peer h-[54px] w-full rounded-lg bg-transparent pl-10 pr-3 pb-1.5 pt-5 text-sm text-foreground outline-none',
            'placeholder:text-transparent',
            trailing && 'pr-11',
          )}
          placeholder={label}
        />

        <label
          htmlFor={id}
          className={cn(
            'pointer-events-none absolute left-10 origin-left transition-all duration-200',
            active
              ? 'top-1.5 text-[10px] font-semibold uppercase tracking-[0.08em]'
              : 'top-1/2 -translate-y-1/2 text-sm text-muted-foreground',
            active && (focused ? 'text-primary-2' : 'text-muted-foreground'),
          )}
        >
          {label}
        </label>

        {trailing}
      </div>

      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-center gap-1 px-1 text-[11.5px] font-medium text-destructive">
          <AlertCircle className="size-3" /> {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="px-1 text-[11px] text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
