import { Area, AreaChart, Bar, BarChart, ResponsiveContainer } from 'recharts';

export function AreaSparkline({
  data,
  color = 'var(--color-success)',
  height = 56,
}: {
  data: number[];
  color?: string;
  height?: number;
}) {
  const points = data.map((value, i) => ({ i, value }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={points} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={`spark-${color.replace(/[^a-z]/gi, '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2}
          fill={`url(#spark-${color.replace(/[^a-z]/gi, '')})`}
          animationDuration={700}
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarSparkline({
  data,
  color = 'var(--color-primary)',
  height = 56,
}: {
  data: number[];
  color?: string;
  height?: number;
}) {
  const points = data.map((value, i) => ({ i, value }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={points} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <Bar dataKey="value" fill={color} radius={[3, 3, 0, 0]} animationDuration={700} animationEasing="ease-out" />
      </BarChart>
    </ResponsiveContainer>
  );
}
