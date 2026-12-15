import type { ApiResponse } from "./types";

const rawApiOrigin: unknown = import.meta.env.VITE_API_BASE_URL;
const API_ORIGIN =
  typeof rawApiOrigin === "string" ? rawApiOrigin.trim().replace(/\/+$/, "") : "";
const API_BASE = `${API_ORIGIN}/api/v1`;

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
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

  if (!response.ok || body === null || body.success !== true) {
    const code = body?.error?.code ?? `HTTP_${response.status}`;
    const message = body?.error?.message ?? `Yêu cầu thất bại (HTTP ${response.status})`;
    throw new ApiClientError(response.status, code, message);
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
    const response = await fetch(`${API_BASE}${path}`, {
      headers: buildHeaders(undefined, true),
    });
    if (!response.ok) {
      throw new ApiClientError(
        response.status,
        `HTTP_${response.status}`,
        `Không tải được tệp media (HTTP ${response.status})`,
      );
    }
    return response.blob();
  },
};
