import { useId } from "react";
import type { SensorReading } from "../api/types";
import { buildSmoothPath } from "../lib/chart";
import { usePathDraw } from "../lib/usePathDraw";

function sparklineCoords(
  series: SensorReading[],
  width = 144,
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
  const padLeft = 4;
  const padRight = 2.5;
  const padY = 5;
  const innerW = Math.max(1, width - padLeft - padRight);
  const innerH = Math.max(1, height - padY * 2);

  return values.map((value, index) => ({
    x: padLeft + (index / (values.length - 1)) * innerW,
    y: height - padY - ((value - min) / span) * innerH,
  }));
}

export function Sparkline({
  series,
  width = 144,
  height = 36,
  className = "h-9 w-36 overflow-visible",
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
  const valid = coords.length >= 2;
  const linePath = valid ? buildSmoothPath(coords) : "";
  const first = coords[0] ?? { x: 0, y: 0 };
  const last = coords[coords.length - 1] ?? { x: 0, y: 0 };
  const baseline = height - 2;
  const areaPath = valid
    ? `${linePath} L ${last.x.toFixed(2)} ${baseline} L ${first.x.toFixed(2)} ${baseline} Z`
    : "";

  const { pathRef, dotRef, areaRef } = usePathDraw({
    pathD: linePath,
    endPoint: last,
    animate: valid,
    duration: 750,
    delay: 90,
  });

  if (!valid) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} role="img" aria-label={label}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path ref={areaRef} d={areaPath} fill={`url(#${gradId})`} />
      <path
        ref={pathRef}
        d={linePath}
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g ref={dotRef} transform={`translate(${last.x.toFixed(2)} ${last.y.toFixed(2)})`}>
        <circle cx={0} cy={0} r="4.25" fill="var(--color-primary)" opacity="0.22" />
        <circle cx={0} cy={0} r="2.25" fill="var(--color-primary)" />
      </g>
    </svg>
  );
}
