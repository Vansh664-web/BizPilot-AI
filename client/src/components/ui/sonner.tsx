import type { ComponentProps } from 'react';
import { Toaster as SonnerToaster, toast } from 'sonner';

type ToasterProps = ComponentProps<typeof SonnerToaster>;

/**
 * App-wide toast renderer. Import `toast` from here (not directly from sonner)
 * so the styling stays consistent across the product.
 */
function Toaster({ ...props }: ToasterProps) {
  return (
    <SonnerToaster
      position="top-right"
      theme="light"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-card group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg group-[.toaster]:rounded-xl',
          title: 'group-[.toaster]:text-sm group-[.toaster]:font-semibold',
          description: 'group-[.toaster]:text-xs group-[.toaster]:text-muted-foreground',
          actionButton:
            'group-[.toaster]:bg-primary group-[.toaster]:text-primary-foreground group-[.toaster]:rounded-md',
          cancelButton:
            'group-[.toaster]:bg-muted group-[.toaster]:text-muted-foreground group-[.toaster]:rounded-md',
        },
      }}
      {...props}
    />
  );
}

export { Toaster, toast };
