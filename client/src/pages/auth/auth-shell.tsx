import type { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Brand } from '@/components/brand';

export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background px-4 py-10 sm:px-6">
      <Brand linkTo="/login" />
      <div className="mx-auto mt-10 max-w-[430px]">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
          )}
        </div>
        {children}
      </div>
      <footer className="mx-auto mt-14 max-w-[430px] text-center text-[10.5px] text-muted-foreground/70">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="size-3" />
          Server-side AI · RLS on every table
        </span>
      </footer>
    </div>
  );
}
