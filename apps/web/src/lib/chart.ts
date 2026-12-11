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
 * Đường cong Catmull-Rom → Bézier (căng 1 = mượt chuẩn).
 * Đi qua đúng từng điểm, không cần thư viện.
 */
export function buildSmoothPath(points: Array<{ x: number; y: number }>, tension = 1): string {
  if (points.length === 0) return "";
  const first = points[0]!;
  if (points.length === 1) return `M ${first.x} ${first.y}`;

  let path = `M ${first.x} ${first.y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] ?? points[index]!;
    const p1 = points[index]!;
    const p2 = points[index + 1]!;
    const p3 = points[index + 2] ?? p2;

    const c1x = p1.x + ((p2.x - p0.x) / 6) * tension;
    const c1y = p1.y + ((p2.y - p0.y) / 6) * tension;
    const c2x = p2.x - ((p3.x - p1.x) / 6) * tension;
    const c2y = p2.y - ((p3.y - p1.y) / 6) * tension;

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
