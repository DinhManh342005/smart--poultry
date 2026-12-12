import { useId } from "react";
import type { SensorReading } from "../api/types";
import { buildSmoothPath } from "../lib/chart";

function sparklineCoords(
  series: SensorReading[],
  width = 140,
  height = 36,
): Array<{ x: number; y: number }> {
  const values = series
    .map((point) => Number(point.value))
    .filter((value) => Number.isFinite(value));
  if (values.length < 2) {
    return [];
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const padX = 3;
  const padY = 4;
  const innerW = Math.max(1, width - padX * 2);
  const innerH = Math.max(1, height - padY * 2);

  return values.map((value, index) => ({
    x: padX + (index / (values.length - 1)) * innerW,
    y: height - padY - ((value - min) / span) * innerH,
  }));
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
  const gradId = useId();
  const coords = sparklineCoords(series, width, height);
  if (coords.length < 2) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  const linePath = buildSmoothPath(coords);
  const first = coords[0]!;
  const last = coords[coords.length - 1]!;
  const baseline = height - 2;
  const areaPath = `${linePath} L ${last.x.toFixed(2)} ${baseline} L ${first.x.toFixed(2)} ${baseline} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} role="img" aria-label={label}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} className="cine-area" fill={`url(#${gradId})`} />
      <path
        d={linePath}
        pathLength={1}
        className="cine-draw"
        data-animate="true"
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="2.25" fill="var(--color-primary)" />
    </svg>
  );
}
