export function formatDate(iso?: string): string {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString("vi-VN");
}

export function formatRelative(iso?: string): string {
  if (!iso) {
    return "—";
  }
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) {
    return iso;
  }
  const minutes = Math.max(0, Math.round((Date.now() - time) / 60_000));
  if (minutes < 1) {
    return "Vừa xong";
  }
  if (minutes < 60) {
    return `${minutes} phút trước`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `${hours} giờ trước`;
  }
  return formatDate(iso);
}

export function formatNumber(value?: string, unit?: string, digits = 1): string {
  if (value === undefined || value === null || value === "") {
    return "—";
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return value;
  }
  const text = numeric.toLocaleString("vi-VN", { maximumFractionDigits: digits });
  return unit ? `${text} ${unit}` : text;
}
