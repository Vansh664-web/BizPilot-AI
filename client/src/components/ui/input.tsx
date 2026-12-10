import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      data-slot="input"
      className={cn(
        'flex h-10 w-full min-w-0 rounded-lg border border-input bg-surface-input px-3 py-2 text-sm shadow-[var(--elevation-1)] outline-none transition-all duration-200',
        'placeholder:text-muted-foreground/60 hover:border-primary/40',
        'focus-visible:border-primary-2 focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:bg-surface-input',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
        'file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';
