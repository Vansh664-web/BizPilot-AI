import { cn } from '@/lib/utils';

export interface GaugeSegment {
  value: number;
  color: string;
  label?: string;
}

/** Semi-circular gauge drawn with SVG dash offsets — no chart library needed. */
export function ArcGauge({
  segments,
  centerLabel,
  centerSub,
  size = 168,
  className,
}: {
  segments: GaugeSegment[];
  centerLabel?: string;
  centerSub?: string;
  size?: number;
  className?: string;
}) {
  const radius = 66;
  const circumference = Math.PI * radius;
  const total = segments.reduce((a, s) => a + Math.max(Number(s.value ?? 0), 0), 0);
  let offset = 0;

  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size * 0.72 }}>
      <svg viewBox="0 0 160 100" className="h-full w-full overflow-visible" role="img">
        <path
          d="M 14 88 A 66 66 0 0 1 146 88"
          fill="none"
          stroke="currentColor"
          className="text-muted/50"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {total > 0 &&
          segments.map((segment, i) => {
            const fraction = Math.max(Number(segment.value ?? 0), 0) / total;
            const length = fraction * circumference;
            const dashOffset = -offset;
            offset += length;
            return (
              <path
                key={i}
                d="M 14 88 A 66 66 0 0 1 146 88"
                fill="none"
                stroke={segment.color}
                strokeWidth="14"
                strokeLinecap={i === segments.length - 1 ? 'round' : 'butt'}
                strokeDasharray={`${Math.max(length - 2, 0)} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            );
          })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        {centerLabel && <span className="num text-xl font-bold tracking-tight">{centerLabel}</span>}
        {centerSub && <span className="text-[10px] text-muted-foreground">{centerSub}</span>}
      </div>
    </div>
  );
}
