import { api } from "./client";
import type {
  ControlDecision,
  ControlMode,
  ControlModeType,
  ControlPolicy,
  RecommendationDecision,
  UpdateControlModeInput,
  UpsertControlPolicyInput,
} from "./types";

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export const DEMO_CONTROL_MODES: Record<string, ControlMode> = {
  "h-a": {
    houseId: "h-a",
    mode: "AI_ASSISTED",
    policyId: "demo-pol-a1",
    enabled: true,
    changedBy: "demo",
    changedAt: minutesAgo(140),
  },
  "h-b": {
    houseId: "h-b",
    mode: "MANUAL",
    policyId: "demo-pol-b1",
    enabled: true,
    changedBy: "demo",
    changedAt: minutesAgo(360),
  },
  "h-c": {
    houseId: "h-c",
    mode: "MANUAL",
    enabled: true,
    changedBy: "demo",
    changedAt: minutesAgo(720),
  },
  "h-d": {
    houseId: "h-d",
    mode: "MANUAL",
    enabled: false,
    changedBy: "demo",
    changedAt: minutesAgo(1440),
  },
};

export const DEMO_CONTROL_POLICIES: Record<string, ControlPolicy[]> = {
  "h-a": [
    {
      id: "demo-pol-a1",
      houseId: "h-a",
      name: "Chính sách úm tiêu chuẩn (AI hỗ trợ)",
      version: 2,
      active: true,
      config: {
        deadbandTempC: 0.5,
        minOnSeconds: 120,
        minOffSeconds: 120,
        fanTargetSpeedPercent: 60,
      },
      safetyBounds: {
        minTempC: 15,
        maxTempC: 42,
        maxHumidityPercent: 95,
        maxConsecutiveCommandsPerHour: 12,
      },
      createdBy: "demo",
      createdAt: minutesAgo(4320),
      updatedAt: minutesAgo(140),
    },
  ],
  "h-b": [
    {
      id: "demo-pol-b1",
      houseId: "h-b",
      name: "Thông gió sinh trưởng",
      version: 1,
      active: true,
      config: {
        deadbandTempC: 0.8,
        minOnSeconds: 180,
        fanTargetSpeedPercent: 75,
      },
      safetyBounds: {
        minTempC: 15,
        maxTempC: 40,
        maxNh3Ppm: 25,
      },
      createdBy: "demo",
      createdAt: minutesAgo(10080),
    },
  ],
};

export const DEMO_RECOMMENDATIONS: Record<string, ControlDecision[]> = {
  "h-a": [
    {
      id: "demo-rec-a1",
      houseId: "h-a",
      policyId: "demo-pol-a1",
      mode: "AI_ASSISTED",
      triggerType: "RISK_EVALUATION",
      decision: {
        status: "PENDING_APPROVAL",
        actionCode: "INCREASE_VENTILATION",
        targetType: "DEVICE",
        summary: "Tăng quạt thông gió Chuồng A lên 70% trong 15 phút do xu hướng nhiệt tăng.",
        commandType: "SET_SPEED",
      },
      executed: false,
      createdAt: minutesAgo(12),
    },
    {
      id: "demo-rec-a2",
      houseId: "h-a",
      policyId: "demo-pol-a1",
      mode: "AI_ASSISTED",
      triggerType: "THRESHOLD",
      decision: {
        status: "ACCEPTED",
        actionCode: "CHECK_WATER_SYSTEM",
        targetType: "STAFF",
        summary: "Kiểm tra áp lực đường ống nước uống sau đợt nhiệt cao.",
      },
      executed: false,
      createdAt: minutesAgo(95),
    },
  ],
  "h-b": [
    {
      id: "demo-rec-b1",
      houseId: "h-b",
      policyId: "demo-pol-b1",
      mode: "AI_ASSISTED",
      triggerType: "ANOMALY",
      decision: {
        status: "REJECTED",
        actionCode: "TURN_ON_FAN",
        targetType: "DEVICE",
        summary: "Bật quạt phụ khi độ ẩm tăng nhanh.",
        rejectionReason: "Đang mở cửa thông gió tự nhiên.",
      },
      executed: false,
      createdAt: minutesAgo(180),
    },
  ],
};

export type RecommendationStatus =
  "PENDING_APPROVAL" | "ACCEPTED" | "REJECTED" | "EXPIRED" | "UNKNOWN";

export function recommendationStatus(decision?: Record<string, unknown>): RecommendationStatus {
  const raw = typeof decision?.status === "string" ? decision.status.toUpperCase() : "";
  if (raw === "PENDING_APPROVAL" || raw === "ACCEPTED" || raw === "REJECTED" || raw === "EXPIRED") {
    return raw;
  }
  return "UNKNOWN";
}

export function recommendationSummary(decision?: Record<string, unknown>): string {
  if (!decision) {
    return "Đề xuất điều khiển";
  }
  for (const key of ["summary", "message", "description", "reason", "actionCode"]) {
    const value = decision[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "Đề xuất điều khiển";
}

export function fetchControlMode(houseId: string): Promise<ControlMode> {
  return api.get<ControlMode>(`/houses/${houseId}/control-mode`);
}

export function updateControlMode(
  houseId: string,
  input: UpdateControlModeInput | { mode: ControlModeType; policyId?: string; enabled?: boolean },
): Promise<ControlMode> {
  if (input.mode === "AUTOMATIC") {
    return Promise.reject(
      new Error(
        "Chế độ Tự động (AUTOMATIC) bị khoá cho đến khi chốt chính sách safe state (DEC-015).",
      ),
    );
  }
  return api.put<ControlMode>(`/houses/${houseId}/control-mode`, input);
}

export function fetchControlPolicies(houseId: string): Promise<ControlPolicy[]> {
  return api.get<ControlPolicy[]>(`/houses/${houseId}/control-policies`);
}

export function createControlPolicy(
  houseId: string,
  input: UpsertControlPolicyInput,
): Promise<ControlPolicy> {
  return api.post<ControlPolicy>(`/houses/${houseId}/control-policies`, input);
}

export function updateControlPolicy(
  houseId: string,
  policyId: string,
  input: UpsertControlPolicyInput,
): Promise<ControlPolicy> {
  return api.put<ControlPolicy>(`/houses/${houseId}/control-policies/${policyId}`, input);
}

export function fetchHouseRecommendations(houseId: string, limit = 20): Promise<ControlDecision[]> {
  return api.get<ControlDecision[]>(`/houses/${houseId}/recommendations?limit=${limit}`);
}

export function acceptRecommendation(
  recommendationId: string,
  note?: string,
): Promise<RecommendationDecision> {
  return api.post<RecommendationDecision>(
    `/recommendations/${recommendationId}/accept`,
    note ? { note } : {},
  );
}

export function rejectRecommendation(
  recommendationId: string,
  reason?: string,
): Promise<RecommendationDecision> {
  return api.post<RecommendationDecision>(
    `/recommendations/${recommendationId}/reject`,
    reason ? { reason } : {},
  );
}
