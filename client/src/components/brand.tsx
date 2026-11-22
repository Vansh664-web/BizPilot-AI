import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { APP } from '@/lib/app-config';

export function Brand({
  compact = false,
  className,
  linkTo = '/app/dashboard',
}: {
  compact?: boolean;
  className?: string;
  linkTo?: string;
}) {
  return (
    <Link
      to={linkTo}
      className={cn('flex min-w-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30', className)}
      aria-label={`${APP.name} home`}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/25">
        <span className="text-[11px] font-extrabold tracking-tight">BP</span>
      </span>
      <span className={cn('min-w-0 leading-tight', compact && 'hidden')}>
        <span className="block truncate text-sm font-semibold tracking-tight">{APP.name}</span>
        <span className="hidden truncate text-[10.5px] text-muted-foreground sm:block">Business OS for Indian trade</span>
      </span>
    </Link>
  );
}
