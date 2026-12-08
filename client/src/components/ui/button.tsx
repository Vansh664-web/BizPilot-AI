import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { SoundManager } from '@/lib/sound-manager';

function attachRipple(e: React.MouseEvent<HTMLElement>) {
  const target = e.currentTarget as HTMLElement;
  if (target.dataset.noRipple) return;
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 2;
  const ripple = document.createElement('span');
  ripple.className = 'btn-ripple';
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
  target.appendChild(ripple);
  ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
}

const buttonVariants = cva(
  "relative overflow-hidden inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium outline-none transition-all duration-200 focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 active:scale-[0.98] hover:scale-[1.02]",
  {
    variants: {
      variant: {
        default:
          'border border-primary bg-primary text-primary-foreground shadow-md shadow-primary/25 hover:border-primary-2 hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/30 hover:ring-2 hover:ring-primary-2/40',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        outline: 'border border-border bg-card/60 backdrop-blur-sm text-foreground shadow-xs hover:bg-surface-hover hover:border-primary-2/40',
        ghost: 'text-foreground hover:bg-surface-hover hover:scale-100 active:scale-100',
        destructive:
          'bg-destructive text-destructive-foreground shadow-sm hover:bg-accent-rose-hover focus-visible:ring-destructive/30',
        link: 'text-primary-2 underline-offset-4 hover:underline hover:scale-100 active:scale-100',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 gap-1.5 rounded-lg px-3 text-xs',
        lg: 'h-11 rounded-xl px-6 text-[15px]',
        icon: 'size-10 rounded-xl hover:scale-100 active:scale-95',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, onClick, onMouseEnter, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        data-slot="button"
        className={cn(buttonVariants({ variant, size }), className)}
        onMouseEnter={(e: React.MouseEvent<HTMLButtonElement>) => {
          if (!asChild && variant === 'default') SoundManager.play('hover');
          onMouseEnter?.(e);
        }}
        onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
          if (!asChild) attachRipple(e);
          onClick?.(e);
        }}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
