export type TempLevel = "normal" | "attention" | "critical" | "cold";

const TEMP_COLD = 24;
const TEMP_NORMAL = 27;
const TEMP_CRITICAL = 30;

export function tempLevel(celsius: number): TempLevel {
  if (celsius >= TEMP_CRITICAL) {
    return "critical";
  }
  if (celsius >= TEMP_NORMAL) {
    return "attention";
  }
  if (celsius < TEMP_COLD) {
    return "cold";
  }
  return "normal";
}

export const TEMP_LEVEL_LABELS: Record<TempLevel, string> = {
  normal: "Bình thường",
  attention: "Chú ý",
  critical: "Nguy hiểm",
  cold: "Dưới ngưỡng",
};
