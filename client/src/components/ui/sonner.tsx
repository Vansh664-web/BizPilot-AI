import type { ComponentProps } from 'react';
import { Toaster as SonnerToaster, toast as sonnerToast } from 'sonner';
import { useTheme } from '@/hooks/use-theme';
import { SoundManager } from '@/lib/sound-manager';

type ToasterProps = ComponentProps<typeof SonnerToaster>;

/**
 * App-wide toast renderer. Import `toast` from here (not directly from sonner)
 * so the styling stays consistent across the product.
 */
function Toaster({ ...props }: ToasterProps) {
  const { theme } = useTheme();
  return (
    <SonnerToaster
      position="top-right"
      theme={theme}
      closeButton
      className="toaster group"
      toastOptions={{
        duration: 4000,
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-card/95 group-[.toaster]:backdrop-blur-xl group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-xl group-[.toaster]:rounded-2xl group-[.toaster]:border-l-4 group-[.toaster]:border-l-primary group-[.toaster]:overflow-hidden',
          title: 'group-[.toaster]:text-sm group-[.toaster]:font-semibold',
          description: 'group-[.toaster]:text-xs group-[.toaster]:text-muted-foreground',
          actionButton:
            'group-[.toaster]:bg-primary group-[.toaster]:text-primary-foreground group-[.toaster]:rounded-lg',
          cancelButton:
            'group-[.toaster]:bg-muted group-[.toaster]:text-muted-foreground group-[.toaster]:rounded-lg',
          closeButton: 'group-[.toaster]:bg-card group-[.toaster]:border-border group-[.toaster]:text-muted-foreground hover:group-[.toaster]:text-foreground',
          success: 'group-[.toaster]:!border-l-success',
          error: 'group-[.toaster]:!border-l-destructive',
          warning: 'group-[.toaster]:!border-l-warning',
          info: 'group-[.toaster]:!border-l-info',
        },
      }}
      {...props}
    />
  );
}

// Sound-aware toast wrapper
const toast = Object.assign(
  ((...args: Parameters<typeof sonnerToast>) => sonnerToast(...args)) as typeof sonnerToast,
  {
    success: (...args: Parameters<typeof sonnerToast.success>) => { SoundManager.play('success'); return sonnerToast.success(...args); },
    error: (...args: Parameters<typeof sonnerToast.error>) => { SoundManager.play('error'); return sonnerToast.error(...args); },
    warning: (...args: Parameters<typeof sonnerToast.warning>) => { SoundManager.play('warning'); return sonnerToast.warning(...args); },
    info: (...args: Parameters<typeof sonnerToast.info>) => sonnerToast.info(...args),
    loading: sonnerToast.loading,
    dismiss: sonnerToast.dismiss,
    message: sonnerToast.message,
    promise: sonnerToast.promise,
    custom: sonnerToast.custom,
  },
);

export { Toaster, toast };
