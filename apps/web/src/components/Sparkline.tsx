import type { SensorReading } from "../api/types";

function sparklinePoints(series: SensorReading[], width = 140, height = 36): string {
  const values = series
    .map((point) => Number(point.value))
    .filter((value) => Number.isFinite(value));
  if (values.length < 2) {
    return "";
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - ((value - min) / span) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function Sparkline({
  series,
  width = 140,
  height = 36,
  className = "h-9 w-36",
  label = "Xu hướng theo thời gian",
}: {
  series: SensorReading[];
  width?: number;
  height?: number;
  className?: string;
  label?: string;
}) {
  const points = sparklinePoints(series, width, height);
  if (!points) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} role="img" aria-label={label}>
      <polyline
        points={points}
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
