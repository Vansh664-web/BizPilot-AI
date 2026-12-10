import type { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: LucideIcon;
  colorClass?: string;
  bgClass?: string;
  className?: string;
}

export function StatCard({ label, value, sub, icon: Icon, colorClass = 'text-primary-2', bgClass = 'from-primary/20 to-primary/5', className }: StatCardProps) {
  return (
    <Card interactive className={cn('overflow-hidden', className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
            <div className={cn('mt-2 font-heading text-2xl font-bold tracking-tight num', colorClass)}>{value}</div>
            {sub ? <div className="mt-1.5 text-[11px] text-muted-foreground">{sub}</div> : null}
          </div>
          {Icon ? (
            <div className={cn('grid size-10 shrink-0 place-items-center rounded-lg bg-gradient-to-br', bgClass)}>
              <Icon className={cn('size-5', colorClass)} />
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
