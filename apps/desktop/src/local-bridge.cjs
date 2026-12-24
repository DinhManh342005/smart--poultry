"use strict";

const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const path = require("node:path");

const { resolveUpstreamApiUrl } = require("./config-store.cjs");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".cjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
]);

/**
 * WHATWG Fetch / Chromium `net/base/port_util.cc` restricted ports that fail
 * navigation with `ERR_UNSAFE_PORT`. Windows ephemeral allocations can land on
 * ports such as 3659 or 4045 when binding with port `0`.
 */
const CHROMIUM_UNSAFE_PORTS = new Set([
  1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77, 79,
  87, 95, 101, 102, 103, 104, 109, 110, 111, 113, 115, 117, 119, 123, 135, 137,
  139, 143, 161, 179, 389, 427, 465, 512, 513, 514, 515, 526, 530, 531, 532,
  540, 548, 554, 556, 563, 587, 601, 636, 989, 990, 993, 995, 1719, 1720, 1723,
  2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669,
  6697, 10080,
]);

const DEFAULT_MAX_BIND_ATTEMPTS = 24;

function isChromiumSafePort(port) {
  return Number.isInteger(port) && port > 0 && port <= 65535 && !CHROMIUM_UNSAFE_PORTS.has(port);
}

function closeServerQuietly(srv) {
  return new Promise((resolve) => {
    try {
      srv.close(() => resolve());
    } catch {
      resolve();
    }
  });
}

function extractBearerToken(authHeader) {
  if (typeof authHeader !== "string") return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return token && token !== "demo" ? token : null;
}

function shouldInspectForAlerts(reqUrl, method, statusCode, contentType) {
  if (method !== "GET" || statusCode < 200 || statusCode >= 300) return false;
  if (!String(contentType || "").toLowerCase().includes("application/json")) return false;
  const pathname = String(reqUrl || "").split("?")[0];
  return pathname === "/api/v1/alerts" || pathname === "/api/v1/dashboard/summary";
}

function parseAlertArrayFromPayload(pathname, rawBuffer) {
  try {
    const parsed = JSON.parse(rawBuffer.toString("utf8"));
    if (!parsed || !parsed.success || !parsed.data) return null;
    if (pathname === "/api/v1/alerts" && Array.isArray(parsed.data.content)) {
      return parsed.data.content;
    }
    if (pathname === "/api/v1/dashboard/summary" && Array.isArray(parsed.data.openAlerts)) {
      return parsed.data.openAlerts;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Localhost-only HTTP bridge (127.0.0.1) serving the bundled Web UI (`web-dist`)
 * and dynamically reverse-proxying `/api/*` to the configured `API_BASE_URL`.
 *
 * This lets `apps/desktop` reuse `apps/web` verbatim with runtime server switching,
 * zero CORS friction, `ngrok-skip-browser-warning` header injection, and passive
 * CRITICAL alert detection for native Desktop Notifications.
 */
class LocalDesktopBridge {
  constructor({
    webDistDir,
    getApiBaseUrl,
    onBearerToken,
    onUnauthorized,
    onAlertsObserved,
    createServer = http.createServer,
    maxBindAttempts = DEFAULT_MAX_BIND_ATTEMPTS,
  }) {
    this.webDistDir = path.resolve(webDistDir);
    this.getApiBaseUrl = getApiBaseUrl;
    this.onBearerToken = onBearerToken;
    this.onUnauthorized = onUnauthorized;
    this.onAlertsObserved = onAlertsObserved;
    this.createServer = createServer;
    this.maxBindAttempts = Math.max(1, Number(maxBindAttempts) || DEFAULT_MAX_BIND_ATTEMPTS);
    this.server = null;
    this.port = 0;
  }

  async start(preferredPort = 0) {
    if (this.server) {
      return this.getUrl();
    }

    if (preferredPort !== 0 && !isChromiumSafePort(preferredPort)) {
      throw new Error(
        `Cổng ${preferredPort} nằm trong danh sách bị Chromium chặn (ERR_UNSAFE_PORT).`,
      );
    }

    const requestHandler = (req, res) => {
      const reqUrl = req.url || "/";
      if (reqUrl.startsWith("/api/") || reqUrl === "/api") {
        this.proxyApiRequest(req, res);
        return;
      }
      this.serveStaticAsset(req, res);
    };

    const attempts = preferredPort === 0 ? this.maxBindAttempts : 1;
    // Hold rejected unsafe-port sockets open briefly so the OS does not recycle the same port immediately.
    const rejectedServers = [];

    try {
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        const candidate = this.createServer(requestHandler);
        const boundPort = await new Promise((resolve, reject) => {
          candidate.once("error", reject);
          candidate.listen(preferredPort, "127.0.0.1", () => {
            const address = candidate.address();
            resolve(typeof address === "object" && address ? address.port : preferredPort);
          });
        });

        if (isChromiumSafePort(boundPort)) {
          this.server = candidate;
          this.port = boundPort;
          return this.getUrl();
        }

        rejectedServers.push(candidate);
      }

      throw new Error(
        `Không chọn được cổng localhost an toàn cho Chromium sau ${attempts} lần thử (ERR_UNSAFE_PORT).`,
      );
    } finally {
      await Promise.all(rejectedServers.map(closeServerQuietly));
    }
  }

  getUrl() {
    if (!this.port) return "";
    return `http://127.0.0.1:${this.port}`;
  }

  async stop() {
    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    this.port = 0;
    await new Promise((resolve) => {
      srv.close(() => resolve());
    });
  }

  serveStaticAsset(req, res) {
    const pathname = decodeURIComponent((req.url || "/").split("?")[0]);
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const resolved = path.resolve(this.webDistDir, relative);

    // Block path traversal outside webDistDir
    if (!resolved.startsWith(this.webDistDir)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    let fileToServe = resolved;
    if (!fs.existsSync(fileToServe) || fs.statSync(fileToServe).isDirectory()) {
      const fallback = path.join(this.webDistDir, "index.html");
      if (!fs.existsSync(fallback)) {
        res.writeHead(503, { "Content-Type": "text/html; charset=utf-8" });
        res.end(
          "<!doctype html><meta charset='utf-8'><body style='font-family:sans-serif;background:#080f1a;color:#f1f5f9;padding:32px'><h2>Chưa có bản build giao diện Web</h2><p>Chạy <code>npm run prepare:web</code> trong <code>apps/desktop</code> để đồng bộ bản build từ <code>apps/web</code>.</p></body>",
        );
        return;
      }
      fileToServe = fallback;
    }

    const ext = path.extname(fileToServe).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": mime,
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=31536000, immutable",
    });
    fs.createReadStream(fileToServe).pipe(res);
  }

  proxyApiRequest(req, res) {
    let targetUrl;
    try {
      targetUrl = new URL(resolveUpstreamApiUrl(this.getApiBaseUrl(), req.url || "/"));
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          success: false,
          data: null,
          meta: { timestamp: new Date().toISOString() },
          error: { code: "INVALID_SERVER_URL", message: err.message },
        }),
      );
      return;
    }

    const outgoingHeaders = {};
    for (const [key, value] of Object.entries(req.headers)) {
      const lower = key.toLowerCase();
      if (HOP_BY_HOP_HEADERS.has(lower) || lower === "host" || lower === "origin" || lower === "referer") {
        continue;
      }
      outgoingHeaders[key] = value;
    }
    outgoingHeaders.host = targetUrl.host;
    outgoingHeaders["ngrok-skip-browser-warning"] = "true";

    const pathname = (req.url || "/").split("?")[0];
    const reqBearer = extractBearerToken(req.headers.authorization);
    const isLogout = pathname === "/api/v1/auth/logout";

    const transport = targetUrl.protocol === "https:" ? https : http;
    const upstreamReq = transport.request(
      targetUrl,
      {
        method: req.method,
        headers: outgoingHeaders,
        timeout: 30000,
      },
      (upstreamRes) => {
        const statusCode = upstreamRes.statusCode || 502;
        const responseHeaders = {};
        for (const [key, value] of Object.entries(upstreamRes.headers)) {
          if (HOP_BY_HOP_HEADERS.has(key.toLowerCase())) continue;
          responseHeaders[key] = value;
        }

        if (isLogout || statusCode === 401) {
          if (typeof this.onUnauthorized === "function") {
            this.onUnauthorized();
          }
        } else if (reqBearer && statusCode >= 200 && statusCode < 300) {
          if (typeof this.onBearerToken === "function") {
            this.onBearerToken(reqBearer);
          }
        }

        const inspectAlerts = shouldInspectForAlerts(
          req.url,
          req.method,
          statusCode,
          upstreamRes.headers["content-type"],
        );

        if (!inspectAlerts) {
          res.writeHead(statusCode, responseHeaders);
          upstreamRes.pipe(res);
          return;
        }

        const chunks = [];
        upstreamRes.on("data", (chunk) => chunks.push(chunk));
        upstreamRes.on("end", () => {
          const body = Buffer.concat(chunks);
          delete responseHeaders["content-length"];
          responseHeaders["content-length"] = String(body.length);
          res.writeHead(statusCode, responseHeaders);
          res.end(body);

          if (typeof this.onAlertsObserved === "function") {
            const alerts = parseAlertArrayFromPayload(pathname, body);
            if (alerts) {
              this.onAlertsObserved(alerts);
            }
          }
        });
      },
    );

    upstreamReq.on("timeout", () => {
      upstreamReq.destroy(new Error("Kết nối tới Backend quá thời gian chờ (30s)."));
    });

    upstreamReq.on("error", (err) => {
      if (res.headersSent) {
        res.end();
        return;
      }
      res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          success: false,
          data: null,
          meta: { timestamp: new Date().toISOString() },
          error: {
            code: "BACKEND_UNREACHABLE",
            message: `Không kết nối được tới máy chủ Backend (${this.getApiBaseUrl()}): ${err.message}`,
          },
        }),
      );
    });

    req.pipe(upstreamReq);
  }
}

module.exports = {
  CHROMIUM_UNSAFE_PORTS,
  LocalDesktopBridge,
  extractBearerToken,
  isChromiumSafePort,
};
