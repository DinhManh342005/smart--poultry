"use strict";

const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_API_BASE_URL = "http://localhost:8080/api/v1";
const CONFIG_FILENAME = "desktop-config.json";

const DEFAULT_CONFIG = Object.freeze({
  apiBaseUrl: DEFAULT_API_BASE_URL,
  notificationsEnabled: true,
  minimizeToTrayOnClose: true,
  theme: "system",
  pollIntervalMs: 15000,
});

/**
 * Normalizes a user-supplied or environment API_BASE_URL into canonical form
 * ending with `/api/v1` (e.g. `http://localhost:8080/api/v1`).
 * Only `http:` and `https:` protocols are accepted.
 */
function normalizeApiBaseUrl(rawValue) {
  if (typeof rawValue !== "string" || !rawValue.trim()) {
    throw new Error("Địa chỉ máy chủ API không được để trống.");
  }

  let candidate = rawValue.trim();
  const hasNonPortScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:(?!\d+(\/|$))/.test(candidate);
  if (!hasNonPortScheme && !/^https?:\/\//i.test(candidate)) {
    candidate = `http://${candidate}`;
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("Địa chỉ máy chủ API không hợp lệ. Ví dụ: http://localhost:8080/api/v1");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Chỉ hỗ trợ giao thức http:// hoặc https://.");
  }

  if (!parsed.hostname) {
    throw new Error("Thiếu tên miền hoặc IP máy chủ.");
  }

  let pathname = parsed.pathname.replace(/\/+$/, "");
  if (pathname === "" || pathname === "/") {
    pathname = "/api/v1";
  } else if (pathname.endsWith("/api")) {
    pathname = `${pathname}/v1`;
  } else if (!pathname.endsWith("/api/v1")) {
    pathname = `${pathname}/api/v1`;
  }

  return `${parsed.origin}${pathname}`;
}

/**
 * Resolves an incoming `/api/...` path from the embedded Web UI against the
 * configured `apiBaseUrl`.
 */
function resolveUpstreamApiUrl(apiBaseUrl, incomingPathAndQuery) {
  const normalizedBase = normalizeApiBaseUrl(apiBaseUrl);
  const parsedBase = new URL(normalizedBase);
  const basePath = parsedBase.pathname.replace(/\/+$/, "");

  const [rawPath, rawQuery] = String(incomingPathAndQuery || "/").split("?");
  let targetPath;
  if (rawPath.startsWith("/api/v1")) {
    targetPath = `${basePath}${rawPath.slice("/api/v1".length)}`;
  } else if (rawPath.startsWith("/api/")) {
    const baseWithoutV1 = basePath.endsWith("/v1") ? basePath.slice(0, -3) : basePath;
    targetPath = `${baseWithoutV1}${rawPath.slice("/api".length)}`;
  } else {
    targetPath = `${basePath}${rawPath.startsWith("/") ? rawPath : `/${rawPath}`}`;
  }

  return `${parsedBase.origin}${targetPath}${rawQuery ? `?${rawQuery}` : ""}`;
}

function sanitizeConfig(raw, envOverride) {
  const merged = { ...DEFAULT_CONFIG };
  if (raw && typeof raw === "object") {
    if (typeof raw.apiBaseUrl === "string") {
      try {
        merged.apiBaseUrl = normalizeApiBaseUrl(raw.apiBaseUrl);
      } catch {
        merged.apiBaseUrl = DEFAULT_API_BASE_URL;
      }
    }
    if (typeof raw.notificationsEnabled === "boolean") {
      merged.notificationsEnabled = raw.notificationsEnabled;
    }
    if (typeof raw.minimizeToTrayOnClose === "boolean") {
      merged.minimizeToTrayOnClose = raw.minimizeToTrayOnClose;
    }
    if (raw.theme === "light" || raw.theme === "dark" || raw.theme === "system") {
      merged.theme = raw.theme;
    }
    if (typeof raw.pollIntervalMs === "number" && Number.isFinite(raw.pollIntervalMs)) {
      merged.pollIntervalMs = Math.max(5000, Math.min(300000, Math.round(raw.pollIntervalMs)));
    }
  }

  if (typeof envOverride === "string" && envOverride.trim()) {
    try {
      merged.apiBaseUrl = normalizeApiBaseUrl(envOverride);
    } catch {
      // Ignore malformed env override and keep persisted/default URL
    }
  }

  return merged;
}

class ConfigStore {
  constructor(userDataDir, options = {}) {
    this.filePath = path.join(userDataDir, CONFIG_FILENAME);
    this.envApiBaseUrl = options.envApiBaseUrl ?? process.env.API_BASE_URL ?? "";
    this.config = this.load();
  }

  load() {
    let parsed = null;
    try {
      if (fs.existsSync(this.filePath)) {
        const rawText = fs.readFileSync(this.filePath, "utf8");
        parsed = JSON.parse(rawText);
      }
    } catch {
      parsed = null;
    }
    // Saved user preference takes priority; env var serves as initial seed if no file exists yet
    const envFallback = parsed && parsed.apiBaseUrl ? "" : this.envApiBaseUrl;
    return sanitizeConfig(parsed, envFallback);
  }

  get() {
    return { ...this.config };
  }

  update(patch) {
    const next = { ...this.config };
    if (patch && typeof patch === "object") {
      if (patch.apiBaseUrl !== undefined) {
        next.apiBaseUrl = normalizeApiBaseUrl(patch.apiBaseUrl);
      }
      if (typeof patch.notificationsEnabled === "boolean") {
        next.notificationsEnabled = patch.notificationsEnabled;
      }
      if (typeof patch.minimizeToTrayOnClose === "boolean") {
        next.minimizeToTrayOnClose = patch.minimizeToTrayOnClose;
      }
      if (patch.theme === "light" || patch.theme === "dark" || patch.theme === "system") {
        next.theme = patch.theme;
      }
      if (typeof patch.pollIntervalMs === "number" && Number.isFinite(patch.pollIntervalMs)) {
        next.pollIntervalMs = Math.max(5000, Math.min(300000, Math.round(patch.pollIntervalMs)));
      }
    }

    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
    this.config = next;
    return this.get();
  }
}

module.exports = {
  DEFAULT_API_BASE_URL,
  DEFAULT_CONFIG,
  ConfigStore,
  normalizeApiBaseUrl,
  resolveUpstreamApiUrl,
  sanitizeConfig,
};
