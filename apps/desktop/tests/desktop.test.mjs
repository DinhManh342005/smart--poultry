import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  DEFAULT_API_BASE_URL,
  ConfigStore,
  normalizeApiBaseUrl,
  resolveUpstreamApiUrl,
} = require("../src/config-store.cjs");
const {
  MIN_WINDOW_WIDTH,
  MIN_WINDOW_HEIGHT,
  buildMainWindowOptions,
  buildSettingsWindowOptions,
  isAllowedExternalUrl,
} = require("../src/window-options.cjs");
const { CriticalAlertWatcher, formatCriticalNotification } = require("../src/alert-watcher.cjs");
const {
  CHROMIUM_UNSAFE_PORTS,
  LocalDesktopBridge,
  isChromiumSafePort,
} = require("../src/local-bridge.cjs");

describe("config-store", () => {
  it("normalizes API_BASE_URL variants to canonical /api/v1", () => {
    assert.equal(normalizeApiBaseUrl("http://localhost:8080"), "http://localhost:8080/api/v1");
    assert.equal(normalizeApiBaseUrl("http://localhost:8080/api/v1/"), "http://localhost:8080/api/v1");
    assert.equal(normalizeApiBaseUrl("https://demo.trycloudflare.com/api"), "https://demo.trycloudflare.com/api/v1");
    assert.equal(normalizeApiBaseUrl("192.168.1.50:8080"), "http://192.168.1.50:8080/api/v1");
    assert.throws(() => normalizeApiBaseUrl(""), /không được để trống/);
    assert.throws(() => normalizeApiBaseUrl("javascript:alert(1)"), /http:\/\/ hoặc https:\/\//);
    assert.throws(() => normalizeApiBaseUrl("file:///etc/passwd"), /http:\/\/ hoặc https:\/\//);
  });

  it("resolves incoming /api/v1 paths cleanly against configured server", () => {
    assert.equal(
      resolveUpstreamApiUrl("http://localhost:8080/api/v1", "/api/v1/houses?page=0&size=20"),
      "http://localhost:8080/api/v1/houses?page=0&size=20",
    );
    assert.equal(
      resolveUpstreamApiUrl("https://farm.example.com/sub/api/v1", "/api/v1/health/ready"),
      "https://farm.example.com/sub/api/v1/health/ready",
    );
  });

  it("persists updated config and supports API_BASE_URL environment seed", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sp-desktop-cfg-"));
    try {
      const store1 = new ConfigStore(tmpDir, { envApiBaseUrl: "https://env-demo.example.com" });
      assert.equal(store1.get().apiBaseUrl, "https://env-demo.example.com/api/v1");

      store1.update({
        apiBaseUrl: "http://10.0.0.5:8080/api/v1",
        notificationsEnabled: false,
        minimizeToTrayOnClose: false,
        theme: "light",
      });

      const store2 = new ConfigStore(tmpDir, { envApiBaseUrl: "https://ignored-when-saved.example.com" });
      assert.equal(store2.get().apiBaseUrl, "http://10.0.0.5:8080/api/v1");
      assert.equal(store2.get().notificationsEnabled, false);
      assert.equal(store2.get().minimizeToTrayOnClose, false);
      assert.equal(store2.get().theme, "light");

      const defaultStore = new ConfigStore(path.join(tmpDir, "fresh"), { envApiBaseUrl: "" });
      assert.equal(defaultStore.get().apiBaseUrl, DEFAULT_API_BASE_URL);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("window-options security invariants", () => {
  it("enforces contextIsolation=true, nodeIntegration=false, sandbox=true and 1200x760 minimum", () => {
    const mainOpts = buildMainWindowOptions({ preloadPath: "/preload.cjs", iconPath: "/icon.png" });
    assert.equal(mainOpts.minWidth, 1200);
    assert.equal(mainOpts.minHeight, 760);
    assert.equal(mainOpts.fullscreenable, false);
    assert.equal(MIN_WINDOW_WIDTH, 1200);
    assert.equal(MIN_WINDOW_HEIGHT, 760);
    assert.equal(mainOpts.webPreferences.contextIsolation, true);
    assert.equal(mainOpts.webPreferences.nodeIntegration, false);
    assert.equal(mainOpts.webPreferences.sandbox, true);
    assert.equal(mainOpts.webPreferences.webSecurity, true);

    const settingsOpts = buildSettingsWindowOptions({ preloadPath: "/preload.cjs", iconPath: "/icon.png" });
    assert.equal(settingsOpts.fullscreenable, false);
    assert.equal(settingsOpts.webPreferences.contextIsolation, true);
    assert.equal(settingsOpts.webPreferences.nodeIntegration, false);
    assert.equal(settingsOpts.webPreferences.sandbox, true);

    const winMainOpts = buildMainWindowOptions({
      preloadPath: "/preload.cjs",
      iconPath: "/icon.ico",
      platform: "win32",
    });
    assert.equal(winMainOpts.titleBarStyle, "hidden");
    assert.equal(winMainOpts.backgroundMaterial, "acrylic");
    assert.equal(winMainOpts.autoHideMenuBar, true);
    assert.equal(winMainOpts.fullscreenable, false);

    assert.equal(isAllowedExternalUrl("https://github.com/DinhManh342005/smart--poultry"), true);
    assert.equal(isAllowedExternalUrl("http://localhost:8080"), true);
    assert.equal(isAllowedExternalUrl("file:///C:/Windows/win.ini"), false);
    assert.equal(isAllowedExternalUrl("javascript:alert(1)"), false);
  });
});

describe("CriticalAlertWatcher", () => {
  it("deduplicates CRITICAL OPEN alerts and skips non-critical or resolved alerts", () => {
    const fired = [];
    const counts = [];
    const watcher = new CriticalAlertWatcher({
      getApiBaseUrl: () => DEFAULT_API_BASE_URL,
      isNotificationsEnabled: () => true,
      onCriticalAlerts: (alerts) => fired.push(alerts),
      onCriticalCountChange: (count) => counts.push(count),
    });

    const sample = [
      { id: "a-1", severity: "WARNING", status: "OPEN", title: "Nhiệt cao nhẹ" },
      { id: "a-2", severity: "CRITICAL", status: "RESOLVED", title: "Đã xử lý" },
      { id: "a-3", severity: "CRITICAL", status: "OPEN", alertType: "THRESHOLD_EXCEEDED", title: "Quá nhiệt 37°C" },
    ];

    const first = watcher.inspectAlerts(sample, { replaceActiveSet: true });
    assert.equal(first.length, 1);
    assert.equal(first[0].id, "a-3");
    assert.equal(fired.length, 1);
    assert.equal(counts.at(-1), 1);

    // Repeating same alert does not re-notify
    const second = watcher.inspectAlerts(sample, { replaceActiveSet: true });
    assert.equal(second.length, 0);
    assert.equal(fired.length, 1);

    const formattedSingle = formatCriticalNotification(first);
    assert.match(formattedSingle.title, /CRITICAL/);
    assert.match(formattedSingle.body, /37°C/);

    const formattedBatch = formatCriticalNotification([
      { id: "a-3", title: "Quá nhiệt 37°C" },
      { id: "a-4", title: "NH3 vượt 35 ppm" },
    ]);
    assert.match(formattedBatch.title, /2 cảnh báo/);
  });

  it("polls backend with Bearer token and clears token on 401", async () => {
    const notified = [];
    let nextStatus = 200;
    const watcher = new CriticalAlertWatcher({
      getApiBaseUrl: () => "http://localhost:8080/api/v1",
      isNotificationsEnabled: () => true,
      onCriticalAlerts: (alerts) => notified.push(...alerts),
      fetchImpl: async (url, init) => {
        assert.match(url, /\/api\/v1\/alerts\?status=OPEN&severity=CRITICAL/);
        assert.equal(init.headers.Authorization, "Bearer jwt-test-token");
        assert.equal(init.headers["ngrok-skip-browser-warning"], "true");
        if (nextStatus === 401) {
          return { status: 401, ok: false, json: async () => ({}) };
        }
        return {
          status: 200,
          ok: true,
          json: async () => ({
            success: true,
            data: {
              content: [{ id: "crit-99", severity: "CRITICAL", status: "OPEN", title: "Chuồng B quá nhiệt" }],
            },
          }),
        };
      },
    });

    watcher.setAuthToken("jwt-test-token");
    assert.equal(watcher.hasActiveToken(), true);

    await watcher.pollOnce();
    assert.equal(notified.length, 1);
    assert.equal(notified[0].id, "crit-99");

    nextStatus = 401;
    await watcher.pollOnce();
    assert.equal(watcher.hasActiveToken(), false);
    watcher.stop();
  });
});

describe("LocalDesktopBridge integration", () => {
  it("guards against Chromium ERR_UNSAFE_PORT values and retries ephemeral allocation", async () => {
    for (const blocked of [3659, 4045, 5060, 6000, 6665, 6697, 10080]) {
      assert.equal(CHROMIUM_UNSAFE_PORTS.has(blocked), true);
      assert.equal(isChromiumSafePort(blocked), false);
    }
    assert.equal(isChromiumSafePort(0), false);
    assert.equal(isChromiumSafePort(-1), false);
    assert.equal(isChromiumSafePort(70000), false);
    assert.equal(isChromiumSafePort(5173), true);
    assert.equal(isChromiumSafePort(49152), true);

    // Explicitly passing a Chromium-blocked port throws immediately.
    const explicitBridge = new LocalDesktopBridge({
      webDistDir: os.tmpdir(),
      getApiBaseUrl: () => DEFAULT_API_BASE_URL,
    });
    await assert.rejects(() => explicitBridge.start(3659), /ERR_UNSAFE_PORT/);

    // Ephemeral allocation automatically retries when OS assigns blocked ports (e.g. 3659, 6667).
    const sequence = [3659, 6667, 49210];
    const closedPorts = [];
    const fakeCreateServer = () => {
      const assigned = sequence.shift();
      return {
        once() {},
        listen(_port, _host, cb) {
          cb();
        },
        address() {
          return { port: assigned };
        },
        close(cb) {
          closedPorts.push(assigned);
          cb();
        },
      };
    };

    const retryBridge = new LocalDesktopBridge({
      webDistDir: os.tmpdir(),
      getApiBaseUrl: () => DEFAULT_API_BASE_URL,
      createServer: fakeCreateServer,
    });

    const url = await retryBridge.start(0);
    assert.equal(url, "http://127.0.0.1:49210");
    assert.equal(isChromiumSafePort(retryBridge.port), true);
    assert.deepEqual(closedPorts, [3659, 6667]);
    await retryBridge.stop();
    assert.deepEqual(closedPorts, [3659, 6667, 49210]);
  });

  it("serves static web bundle, proxies /api/v1 with ngrok header, captures token, and observes CRITICAL alerts", async () => {
    const tmpWebDir = fs.mkdtempSync(path.join(os.tmpdir(), "sp-desktop-web-"));
    fs.writeFileSync(path.join(tmpWebDir, "index.html"), "<!doctype html><h1>Smart Poultry Web</h1>", "utf8");

    let lastUpstreamHeaders = null;
    const mockBackend = http.createServer((req, res) => {
      lastUpstreamHeaders = req.headers;
      if (req.url === "/api/v1/alerts?status=OPEN") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            success: true,
            data: {
              content: [{ id: "alert-crit-1", severity: "CRITICAL", status: "OPEN", title: "Nhiệt độ 38.2°C" }],
            },
          }),
        );
        return;
      }
      if (req.url === "/api/v1/auth/logout") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: true, data: {} }));
        return;
      }
      if (req.url === "/api/v1/media/m1/content") {
        res.writeHead(302, { Location: "https://s3.example.com/presigned.jpg" });
        res.end();
        return;
      }
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ success: false, error: { code: "RESOURCE_NOT_FOUND", message: "Not found" } }));
    });

    await new Promise((resolve) => mockBackend.listen(0, "127.0.0.1", resolve));
    const backendPort = mockBackend.address().port;

    const capturedTokens = [];
    let clearedCount = 0;
    const observedAlerts = [];

    const bridge = new LocalDesktopBridge({
      webDistDir: tmpWebDir,
      getApiBaseUrl: () => `http://127.0.0.1:${backendPort}/api/v1`,
      onBearerToken: (token) => capturedTokens.push(token),
      onUnauthorized: () => {
        clearedCount += 1;
      },
      onAlertsObserved: (alerts) => observedAlerts.push(...alerts),
    });

    try {
      const bridgeUrl = await bridge.start(0);
      assert.equal(isChromiumSafePort(bridge.port), true);

      // 1. Serves bundled index.html
      const htmlRes = await fetch(`${bridgeUrl}/`);
      assert.equal(htmlRes.status, 200);
      assert.match(await htmlRes.text(), /Smart Poultry Web/);

      // 2. Proxies /api/v1/alerts, injects ngrok header, captures Bearer token & observes CRITICAL alert
      const alertsRes = await fetch(`${bridgeUrl}/api/v1/alerts?status=OPEN`, {
        headers: { Authorization: "Bearer live-session-jwt" },
      });
      assert.equal(alertsRes.status, 200);
      const alertsJson = await alertsRes.json();
      assert.equal(alertsJson.data.content[0].id, "alert-crit-1");
      assert.equal(lastUpstreamHeaders["ngrok-skip-browser-warning"], "true");
      assert.deepEqual(capturedTokens, ["live-session-jwt"]);
      assert.equal(observedAlerts.length, 1);
      assert.equal(observedAlerts[0].id, "alert-crit-1");

      // 3. Passes through 302 redirect (B2 presigned GET)
      const mediaRes = await fetch(`${bridgeUrl}/api/v1/media/m1/content`, { redirect: "manual" });
      assert.equal(mediaRes.status, 302);
      assert.equal(mediaRes.headers.get("location"), "https://s3.example.com/presigned.jpg");

      // 4. Clears captured token on /auth/logout
      await fetch(`${bridgeUrl}/api/v1/auth/logout`, {
        method: "POST",
        headers: { Authorization: "Bearer live-session-jwt" },
      });
      assert.equal(clearedCount, 1);
    } finally {
      await bridge.stop();
      await new Promise((resolve) => mockBackend.close(resolve));
      fs.rmSync(tmpWebDir, { recursive: true, force: true });
    }
  });
});
