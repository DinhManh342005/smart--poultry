import type { ChartPoint } from "../api/dashboard";

/** "HH:mm" → phút trong ngày; null nếu không đúng dạng. */
export function parseClock(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Khoảng cách mẫu (giờ) suy ra từ nhãn thời gian; đoán 1 giờ nếu không đọc được. */
export function seriesSpanHours(series: ChartPoint[]): { stepHours: number; spanHours: number } {
  if (series.length < 2) return { stepHours: 1, spanHours: 0 };
  const minutes = series.map((point) => parseClock(point.time));
  if (minutes.some((value) => value === null)) {
    return { stepHours: 1, spanHours: series.length - 1 };
  }
  const deltas: number[] = [];
  for (let index = 1; index < minutes.length; index += 1) {
    const delta = ((minutes[index]! - minutes[index - 1]!) + 1440) % 1440;
    deltas.push(delta === 0 ? 60 : delta);
  }
  deltas.sort((a, b) => a - b);
  const stepMinutes = deltas[Math.floor(deltas.length / 2)] ?? 60;
  return { stepHours: stepMinutes / 60, spanHours: (series.length - 1) * (stepMinutes / 60) };
}

/** Cắt về N giờ gần nhất; trả nguyên chuỗi nếu cửa sổ lớn hơn dữ liệu. */
export function takeWindow(
  series: ChartPoint[],
  hours: number,
): { points: ChartPoint[]; stepHours: number; spanHours: number } {
  const { stepHours, spanHours } = seriesSpanHours(series);
  if (series.length < 3 || hours >= spanHours) {
    return { points: series, stepHours, spanHours };
  }
  const count = Math.max(3, Math.min(series.length, Math.round(hours / stepHours) + 1));
  return { points: series.slice(series.length - count), stepHours, spanHours };
}

/**
 * Đường cong Monotone Cubic Hermite (Fritsch–Carlson, tương đương D3 curveMonotoneX).
 * Mượt, đi qua đúng mọi điểm đo và không bao giờ vọt lố (overshoot) qua đỉnh/đáy thật.
 */
export function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  const n = points.length;
  if (n === 0) return "";
  const first = points[0]!;
  if (n === 1) return `M ${first.x} ${first.y}`;
  if (n === 2) {
    const second = points[1]!;
    return `M ${first.x} ${first.y} L ${second.x} ${second.y}`;
  }

  const dx = new Array<number>(n - 1);
  const slopes = new Array<number>(n - 1);
  for (let i = 0; i < n - 1; i += 1) {
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const stepX = p2.x - p1.x;
    dx[i] = stepX;
    slopes[i] = stepX === 0 ? 0 : (p2.y - p1.y) / stepX;
  }

  const tangents = new Array<number>(n).fill(0);
  tangents[0] = slopes[0]!;
  tangents[n - 1] = slopes[n - 2]!;

  for (let i = 1; i < n - 1; i += 1) {
    const s0 = slopes[i - 1]!;
    const s1 = slopes[i]!;
    if (s0 * s1 <= 0) {
      tangents[i] = 0;
    } else {
      const h0 = dx[i - 1]!;
      const h1 = dx[i]!;
      const denom = (2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1;
      tangents[i] = denom === 0 ? 0 : (3 * (h0 + h1)) / denom;
    }
  }

  for (let i = 0; i < n - 1; i += 1) {
    const s = slopes[i]!;
    if (s === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }
    const a = tangents[i]! / s;
    const b = tangents[i + 1]! / s;
    const hypot = Math.hypot(a, b);
    if (hypot > 3) {
      const scale = 3 / hypot;
      tangents[i] = scale * a * s;
      tangents[i + 1] = scale * b * s;
    }
  }

  let path = `M ${first.x} ${first.y}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const h = (p2.x - p1.x) / 3;
    const c1x = p1.x + h;
    const c1y = p1.y + tangents[i]! * h;
    const c2x = p2.x - h;
    const c2y = p2.y - tangents[i + 1]! * h;
    path += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

/** Chọn chỉ số vẽ nhãn trục x sao cho không chồng nhau và chừa chỗ cho nhãn cuối. */
export function pickLabelIndices(
  count: number,
  xOf: (index: number) => number,
  options: { minGap: number; endPadding: number; endX: number },
): number[] {
  if (count <= 0) return [];
  const wanted = Math.max(1, Math.round(count / 6));
  const indices: number[] = [];
  for (let index = 0; index < count - 1; index += wanted) {
    if (xOf(index) > options.endX - options.endPadding) continue;
    const previous = indices[indices.length - 1];
    if (previous !== undefined && xOf(index) - xOf(previous) < options.minGap) continue;
    indices.push(index);
  }
  return indices;
}
