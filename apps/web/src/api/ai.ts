import { api } from "./client";
import type { AnomalyResult, ForecastResult, RiskEvaluationResult, SensorMetric } from "./types";

function minutesOffset(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

export const DEMO_RISK_EVALUATIONS: Record<string, RiskEvaluationResult> = {
  "h-a": {
    houseId: "h-a",
    flockId: "demo-flock-a",
    flockAgeDays: 12,
    flockStage: "BROODING",
    level: "LOW",
    evidence: [
      {
        metric: "TEMPERATURE",
        summary: "Nhiệt độ trung bình 25,4 °C nằm trong vùng an toàn của đàn úm 12 ngày.",
      },
      { metric: "NH3", summary: "Nồng độ NH₃ 8 ppm ở mức thấp, thông gió ổn định." },
    ],
    recommendations: [
      {
        actionCode: "MAINTAIN_VENTILATION",
        targetType: "STAFF",
        summary: "Duy trì lịch đảo trấu buổi chiều và theo dõi độ ẩm nền chuồng.",
      },
    ],
    contributingFactors: {
      temperatureRisk: "Thấp",
      airQualityRisk: "Thấp",
      dataFreshness: "Tốt (2 phút trước)",
    },
    ruleVersion: "rule-baseline-v1.0",
    modelName: "rule_baseline",
    modelVersion: "1.0.0-demo",
    generatedAt: minutesOffset(-2),
    warnings: [
      {
        code: "DEMO_DATA",
        message: "Kết quả mô phỏng (SIMULATED), không phải suy luận từ cảm biến thật.",
      },
    ],
  },
  "h-b": {
    houseId: "h-b",
    flockId: "demo-flock-b",
    flockAgeDays: 21,
    flockStage: "GROWING",
    level: "HIGH",
    evidence: [
      {
        metric: "TEMPERATURE",
        summary: "Nhiệt độ 29,8 °C vượt ngưỡng chú ý 28,9 °C trong 3 mẫu liên tiếp.",
      },
      { metric: "NH3", summary: "NH₃ đạt 21 ppm kèm độ ẩm 78%, tăng nguy cơ stress nhiệt." },
    ],
    recommendations: [
      {
        actionCode: "INCREASE_VENTILATION",
        targetType: "DEVICE",
        summary:
          "Đề xuất tăng quạt thông gió Chuồng B lên 70% trong 15 phút (cần quản lý duyệt tại trang Điều khiển).",
      },
      {
        actionCode: "CHECK_WATER_SYSTEM",
        targetType: "STAFF",
        summary: "Kiểm tra nguồn nước mát và bổ sung điện giải cho đàn sinh trưởng.",
      },
    ],
    contributingFactors: {
      temperatureRisk: "Cao (vượt ngưỡng chú ý)",
      humidityRisk: "Trung bình (78%)",
      nh3Risk: "Cần chú ý (21 ppm)",
    },
    ruleVersion: "rule-baseline-v1.0",
    modelName: "rule_baseline",
    modelVersion: "1.0.0-demo",
    generatedAt: minutesOffset(-1),
    warnings: [
      {
        code: "DEMO_DATA",
        message: "Kết quả mô phỏng (SIMULATED), không phải suy luận từ cảm biến thật.",
      },
    ],
  },
  "h-c": {
    houseId: "h-c",
    flockId: "demo-flock-c",
    flockAgeDays: 34,
    flockStage: "FINISHING",
    level: "MEDIUM",
    evidence: [
      {
        metric: "TEMPERATURE",
        summary: "Nhiệt độ 27,9 °C tiến sát ngưỡng chú ý cho đàn giai đoạn vỗ béo.",
      },
    ],
    recommendations: [
      {
        actionCode: "MONITOR_AFTERNOON_PEAK",
        targetType: "STAFF",
        summary: "Theo dõi đỉnh nhiệt khung 13:00–15:00 và kiểm tra tốc độ quạt hút.",
      },
    ],
    contributingFactors: {
      temperatureRisk: "Trung bình",
      airQualityRisk: "Bình thường (14 ppm)",
    },
    ruleVersion: "rule-baseline-v1.0",
    modelName: "rule_baseline",
    modelVersion: "1.0.0-demo",
    generatedAt: minutesOffset(-4),
  },
  "h-d": {
    houseId: "h-d",
    level: "MEDIUM",
    evidence: [
      {
        metric: "TEMPERATURE",
        summary: "Nhiệt độ 21,3 °C dưới ngưỡng vận hành chuẩn; chuồng hiện đang trống.",
      },
    ],
    recommendations: [
      {
        actionCode: "PREHEAT_BEFORE_PLACEMENT",
        targetType: "STAFF",
        summary: "Kiểm tra đèn sưởi và cảm biến trước khi nhập đàn mới.",
      },
    ],
    contributingFactors: {
      flockPresence: "Chuồng trống",
      sensorHealth: "Cảm biến NH₃ mất kết nối 42 phút",
    },
    ruleVersion: "rule-baseline-v1.0",
    modelName: "rule_baseline",
    modelVersion: "1.0.0-demo",
    generatedAt: minutesOffset(-5),
  },
};

export function buildDemoForecast(
  houseId: string,
  metric: SensorMetric,
  horizonMinutes: number,
): ForecastResult {
  const baseByHouse: Record<string, Record<string, number>> = {
    "h-a": { TEMPERATURE: 25.4, HUMIDITY: 62, NH3: 8 },
    "h-b": { TEMPERATURE: 29.8, HUMIDITY: 78, NH3: 21 },
    "h-c": { TEMPERATURE: 27.9, HUMIDITY: 70, NH3: 14 },
    "h-d": { TEMPERATURE: 21.3, HUMIDITY: 58, NH3: 5 },
  };
  const start = baseByHouse[houseId]?.[metric] ?? 26.0;
  const slope = houseId === "h-b" ? 0.025 : houseId === "h-d" ? -0.012 : 0.01;
  const predicted = Number((start + slope * horizonMinutes).toFixed(1));
  const uncertainty = metric === "TEMPERATURE" ? 0.6 : metric === "HUMIDITY" ? 2.8 : 1.5;

  const steps = 6;
  const forecasts = Array.from({ length: steps }, (_, index) => {
    const mins = Math.round(((index + 1) / steps) * horizonMinutes);
    return {
      horizonMinutes: mins,
      predictedTime: minutesOffset(mins),
      predictedValue: Number((start + slope * mins).toFixed(2)),
    };
  });

  return {
    houseId,
    metric,
    horizonMinutes,
    horizonSeconds: horizonMinutes * 60,
    targetTime: minutesOffset(horizonMinutes),
    value: predicted,
    uncertainty,
    forecasts,
    baselineComparison: {
      latestObserved: start,
      delta: Number((predicted - start).toFixed(2)),
      trend:
        predicted > start + 0.1 ? "Tăng nhẹ" : predicted < start - 0.1 ? "Giảm nhẹ" : "Ổn định",
    },
    modelName: "timeseries_regression",
    modelVersion: "1.0.0-demo",
    generatedAt: minutesOffset(-1),
    warnings: [{ code: "DEMO_DATA", message: "Dự báo mô phỏng (SIMULATED) ở chế độ demo." }],
  };
}

export function buildDemoAnomaly(houseId: string, metric: SensorMetric): AnomalyResult {
  const isHouseB = houseId === "h-b";
  return {
    houseId,
    metric,
    anomalyScore: isHouseB ? 0.74 : 0.16,
    flags: isHouseB
      ? [
          {
            type: "SUSTAINED_DRIFT",
            severity: "WARNING",
            message:
              "Chuỗi đo tăng đều bất thường trong 45 phút gần nhất so với đường cơ sở rolling-z.",
          },
        ]
      : [],
    evidence: {
      zScorePeak: isHouseB ? 2.65 : 0.82,
      samplesEvaluated: 36,
      staleSamples: 0,
    },
    evaluatedWindow: [minutesOffset(-180), minutesOffset(0)],
    baselineMethod: "rolling_zscore_iqr",
    modelName: "anomaly_baseline",
    modelVersion: "1.0.0-demo",
    generatedAt: minutesOffset(-1),
    warnings: [{ code: "DEMO_DATA", message: "Phân tích bất thường mô phỏng (SIMULATED)." }],
  };
}

export function evaluateHouseRisk(houseId: string): Promise<RiskEvaluationResult> {
  return api.post<RiskEvaluationResult>("/ai/risk-evaluation", { houseId });
}

export function forecastEnvironment(input: {
  houseId: string;
  metric: SensorMetric;
  horizonMinutes: number;
  historyMinutes?: number;
}): Promise<ForecastResult> {
  return api.post<ForecastResult>("/ai/forecast", input);
}

export function analyzeAnomaly(input: {
  houseId: string;
  metric: SensorMetric;
  sensitivity?: number;
}): Promise<AnomalyResult> {
  return api.post<AnomalyResult>("/ai/anomaly-analysis", input);
}
