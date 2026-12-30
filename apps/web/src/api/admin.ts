import { api } from "./client";
import type {
  AuditLogEntry,
  CreateUserInput,
  PageResponse,
  UpdateOwnProfileInput,
  UpdateUserInput,
  UpdateUserStatusInput,
  UserProfile,
} from "./types";

function minutesAgoIso(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export const DEMO_ADMIN_USERS: UserProfile[] = [
  {
    id: "demo-user",
    username: "admin",
    email: "admin@smartpoultry.vn",
    fullName: "Đinh Đức Mạnh",
    phone: "0908 312 456",
    isActive: true,
    isLocked: false,
    roles: ["ADMIN"],
    houseAssignments: ["h-a", "h-b", "h-c", "h-d"],
    lastLoginAt: minutesAgoIso(8),
    createdAt: minutesAgoIso(60 * 24 * 60),
  },
  {
    id: "demo-user-manager",
    username: "quanly_trangtrai",
    email: "manager@smartpoultry.vn",
    fullName: "Lê Xuân Đạt",
    phone: "0912 645 890",
    isActive: true,
    isLocked: false,
    roles: ["FARM_MANAGER"],
    houseAssignments: ["h-a", "h-b", "h-c"],
    lastLoginAt: minutesAgoIso(45),
    createdAt: minutesAgoIso(60 * 24 * 45),
  },
  {
    id: "demo-user-staff",
    username: "kythuat_ca1",
    email: "staff.ca1@smartpoultry.vn",
    fullName: "Nguyễn Văn Hùng",
    phone: "0987 401 223",
    isActive: true,
    isLocked: false,
    roles: ["STAFF"],
    houseAssignments: ["h-a", "h-b"],
    lastLoginAt: minutesAgoIso(190),
    createdAt: minutesAgoIso(60 * 24 * 30),
  },
];

export const DEMO_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: "demo-aud-1",
    actorId: "admin",
    actorType: "USER",
    action: "UPSERT_THRESHOLDS",
    resourceType: "HOUSE_THRESHOLD",
    resourceId: "h-a",
    correlationId: "req-91a4f2c8",
    outcome: "SUCCESS",
    createdAt: minutesAgoIso(15),
  },
  {
    id: "demo-aud-2",
    actorId: "quanly_trangtrai",
    actorType: "USER",
    action: "CREATE_DEVICE_COMMAND",
    resourceType: "DEVICE_COMMAND",
    resourceId: "FAN-A-01",
    correlationId: "req-7bc12e90",
    outcome: "SUCCESS",
    createdAt: minutesAgoIso(38),
  },
  {
    id: "demo-aud-3",
    actorId: "ai-vision-worker",
    actorType: "AI_SERVICE",
    action: "COMPLETE_VISION_JOB",
    resourceType: "ANALYSIS_JOB",
    resourceId: "demo-job-b1",
    correlationId: "req-55d8e011",
    outcome: "SUCCESS",
    createdAt: minutesAgoIso(62),
  },
  {
    id: "demo-aud-4",
    actorId: "kythuat_ca1",
    actorType: "USER",
    action: "UPDATE_CONTROL_MODE_AUTOMATIC",
    resourceType: "CONTROL_MODE",
    resourceId: "h-b",
    correlationId: "req-3e01aa72",
    outcome: "DENIED",
    errorMessage: "Chế độ Tự động bị chặn do chưa đạt đủ điều kiện an toàn.",
    createdAt: minutesAgoIso(145),
  },
];

export function fetchMyProfile(): Promise<UserProfile> {
  return api.get<UserProfile>("/users/me");
}

export function updateMyProfile(input: UpdateOwnProfileInput): Promise<UserProfile> {
  return api.patch<UserProfile>("/users/me", input);
}

export function fetchAdminUsers(page = 0, size = 50): Promise<PageResponse<UserProfile>> {
  return api.get<PageResponse<UserProfile>>(`/admin/users?page=${page}&size=${size}`);
}

export function createAdminUser(input: CreateUserInput): Promise<UserProfile> {
  return api.post<UserProfile>("/admin/users", input);
}

export function updateAdminUser(userId: string, input: UpdateUserInput): Promise<UserProfile> {
  return api.patch<UserProfile>(`/admin/users/${userId}`, input);
}

export function updateAdminUserStatus(
  userId: string,
  input: UpdateUserStatusInput,
): Promise<UserProfile> {
  return api.patch<UserProfile>(`/admin/users/${userId}/status`, input);
}

export interface AuditLogQuery {
  actorId?: string;
  resourceType?: string;
  action?: string;
  page?: number;
  size?: number;
}

export function buildAuditLogsPath(query: AuditLogQuery = {}): string {
  const params = new URLSearchParams();
  if (query.actorId && query.actorId.trim()) params.set("actorId", query.actorId.trim());
  if (query.resourceType && query.resourceType.trim()) {
    params.set("resourceType", query.resourceType.trim());
  }
  if (query.action && query.action.trim()) params.set("action", query.action.trim());
  params.set("page", String(query.page ?? 0));
  params.set("size", String(query.size ?? 30));
  return `/admin/audit-logs?${params.toString()}`;
}

export function fetchAuditLogs(query: AuditLogQuery = {}): Promise<PageResponse<AuditLogEntry>> {
  return api.get<PageResponse<AuditLogEntry>>(buildAuditLogsPath(query));
}
