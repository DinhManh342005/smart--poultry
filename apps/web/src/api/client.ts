import type { ApiErrorDetail, ApiResponse } from "./types";

const rawApiOrigin: unknown = import.meta.env.VITE_API_BASE_URL;
const API_ORIGIN = typeof rawApiOrigin === "string" ? rawApiOrigin.trim().replace(/\/+$/, "") : "";
const API_BASE = `${API_ORIGIN}/api/v1`;

const SESSION_EXPIRED_MESSAGE =
  "Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.";

const FIELD_LABELS: Record<string, string> = {
  houseId: "Chuồng",
  farmId: "Trang trại",
  flockId: "Đàn gà",
  code: "Mã",
  name: "Tên",
  breedType: "Giống gà",
  startDate: "Ngày nhập chuồng",
  initialCount: "Số lượng ban đầu",
  capacity: "Sức chứa",
  recordDate: "Ngày ghi nhận",
  averageWeight: "Khối lượng TB",
  feedAmount: "Lượng thức ăn",
  waterAmount: "Lượng nước uống",
  mortalityCount: "Số chết",
  cullCount: "Số loại thải",
  amount: "Số lượng",
  quantity: "Số lượng",
  title: "Tiêu đề",
  scheduledAt: "Thời gian dự kiến",
  administeredAt: "Thời điểm tiêm",
  occurredAt: "Thời điểm xảy ra",
  vaccineName: "Tên vắc-xin",
  deviceCode: "Mã thiết bị",
  deviceType: "Loại thiết bị",
  username: "Tên đăng nhập",
  email: "Email",
  password: "Mật khẩu",
  fullName: "Họ tên",
  phone: "Số điện thoại",
  roles: "Vai trò",
  sourceReference: "Nguồn tham khảo",
  content: "Nội dung",
  originalFilename: "Tên tệp",
  contentType: "Định dạng tệp",
  fileSize: "Dung lượng tệp",
  unit: "Đơn vị",
};

function parseErrorDetails(raw: unknown): ApiErrorDetail[] {
  if (!Array.isArray(raw)) return [];
  const parsed: ApiErrorDetail[] = [];
  for (const item of raw) {
    if (typeof item === "string" && item.trim()) {
      parsed.push({ issue: item.trim() });
      continue;
    }
    if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      const field =
        typeof obj.field === "string" && obj.field.trim() ? obj.field.trim() : undefined;
      const issue =
        typeof obj.issue === "string" && obj.issue.trim() ? obj.issue.trim() : undefined;
      const message =
        typeof obj.message === "string" && obj.message.trim() ? obj.message.trim() : undefined;
      if (field || issue || message) {
        parsed.push({
          ...(field ? { field } : {}),
          ...(issue ? { issue } : {}),
          ...(message ? { message } : {}),
        });
      }
    }
  }
  return parsed;
}

export function formatApiErrorMessage(baseMessage: string, details: ApiErrorDetail[]): string {
  if (details.length === 0) return baseMessage;
  const parts = details
    .map((detail) => {
      const text = detail.issue ?? detail.message ?? "";
      if (detail.field) {
        const label = FIELD_LABELS[detail.field] ?? detail.field;
        return text ? `${label}: ${text}` : label;
      }
      return text;
    })
    .filter(Boolean);
  if (parts.length === 0) return baseMessage;
  return `${baseMessage} (${parts.join("; ")})`;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(formatApiErrorMessage(message, details));
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type UnauthorizedHandler = (reason: string) => void;

let authToken: string | null = null;
let unauthorizedHandler: UnauthorizedHandler | null = null;
let sessionExpired = false;

export function setAuthToken(token: string | null): void {
  authToken = token;
  sessionExpired = false;
}

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

function isAuthLifecyclePath(path: string): boolean {
  const normalized = path.split("?")[0] ?? path;
  return normalized === "/auth/login" || normalized === "/auth/logout";
}

function handleUnauthorizedIfNeeded(path: string): void {
  if (isAuthLifecyclePath(path) || !authToken || authToken === "demo") {
    return;
  }
  const alreadyExpired = sessionExpired;
  sessionExpired = true;
  authToken = null;
  if (!alreadyExpired) {
    unauthorizedHandler?.(SESSION_EXPIRED_MESSAGE);
  }
}

function buildHeaders(extra?: HeadersInit, isMultipart = false): Headers {
  const headers = new Headers(extra);
  if (!isMultipart && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (authToken) {
    headers.set("Authorization", `Bearer ${authToken}`);
  }
  return headers;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (sessionExpired && !isAuthLifecyclePath(path)) {
    throw new ApiClientError(401, "UNAUTHENTICATED", SESSION_EXPIRED_MESSAGE);
  }

  const isMultipart = typeof FormData !== "undefined" && init.body instanceof FormData;
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: buildHeaders(init.headers, isMultipart),
  });

  let body: ApiResponse<T> | null = null;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch {
    body = null;
  }

  if (response.status === 401) {
    handleUnauthorizedIfNeeded(path);
  }

  if (!response.ok || body === null || body.success !== true) {
    const code = body?.error?.code ?? `HTTP_${response.status}`;
    const details = parseErrorDetails(body?.error?.details);
    const message =
      response.status === 401 && !isAuthLifecyclePath(path)
        ? SESSION_EXPIRED_MESSAGE
        : (body?.error?.message ?? `Yêu cầu thất bại (HTTP ${response.status})`);
    throw new ApiClientError(response.status, code, message, details);
  }

  return body.data as T;
}

export const api = {
  get<T>(path: string): Promise<T> {
    return request<T>(path);
  },
  post<T>(path: string, data?: unknown): Promise<T> {
    return request<T>(path, {
      method: "POST",
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
  },
  put<T>(path: string, data?: unknown): Promise<T> {
    return request<T>(path, {
      method: "PUT",
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
  },
  patch<T>(path: string, data?: unknown): Promise<T> {
    return request<T>(path, {
      method: "PATCH",
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
  },
  postForm<T>(path: string, formData: FormData): Promise<T> {
    return request<T>(path, {
      method: "POST",
      body: formData,
    });
  },
  async getBlob(path: string): Promise<Blob> {
    if (sessionExpired && !isAuthLifecyclePath(path)) {
      throw new ApiClientError(401, "UNAUTHENTICATED", SESSION_EXPIRED_MESSAGE);
    }

    const response = await fetch(`${API_BASE}${path}`, {
      headers: buildHeaders(undefined, true),
    });

    if (response.status === 401) {
      handleUnauthorizedIfNeeded(path);
      throw new ApiClientError(401, "UNAUTHENTICATED", SESSION_EXPIRED_MESSAGE);
    }

    if (!response.ok) {
      let body: ApiResponse<unknown> | null = null;
      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        try {
          body = (await response.json()) as ApiResponse<unknown>;
        } catch {
          body = null;
        }
      }
      const code = body?.error?.code ?? `HTTP_${response.status}`;
      const details = parseErrorDetails(body?.error?.details);
      const message = body?.error?.message ?? `Không tải được tệp media (HTTP ${response.status})`;
      throw new ApiClientError(response.status, code, message, details);
    }
    return response.blob();
  },
};
