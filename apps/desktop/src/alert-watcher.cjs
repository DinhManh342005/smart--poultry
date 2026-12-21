"use strict";

const { resolveUpstreamApiUrl } = require("./config-store.cjs");

const ALERT_TYPE_LABELS = {
  THRESHOLD_EXCEEDED: "Vượt ngưỡng",
  ANOMALY_DETECTED: "Bất thường AI",
  FORECAST_WARNING: "Cảnh báo dự báo",
  DEVICE_OFFLINE: "Thiết bị mất kết nối",
  DATA_QUALITY: "Chất lượng cảm biến",
  CONTROL_FAILURE: "Lỗi điều khiển",
};

/**
 * Watches for OPEN CRITICAL alerts (via passive bridge inspection + background polling)
 * and invokes `onCriticalAlerts` once per newly seen alert ID so native Desktop
 * Notifications fire reliably without spamming duplicates.
 */
class CriticalAlertWatcher {
  constructor({
    getApiBaseUrl,
    isNotificationsEnabled,
    getPollIntervalMs = () => 15000,
    onCriticalAlerts,
    onCriticalCountChange,
    fetchImpl = globalThis.fetch,
  }) {
    this.getApiBaseUrl = getApiBaseUrl;
    this.isNotificationsEnabled = isNotificationsEnabled;
    this.getPollIntervalMs = getPollIntervalMs;
    this.onCriticalAlerts = onCriticalAlerts;
    this.onCriticalCountChange = onCriticalCountChange;
    this.fetchImpl = fetchImpl;

    this.authToken = null;
    this.notifiedIds = new Set();
    this.activeCriticalIds = new Set();
    this.timer = null;
    this.pollingInFlight = false;
  }

  setAuthToken(token) {
    if (typeof token !== "string") return;
    const trimmed = token.trim();
    if (!trimmed || trimmed === "demo") return;
    const changed = this.authToken !== trimmed;
    this.authToken = trimmed;
    if (changed) {
      this.start();
    }
  }

  clearAuthToken() {
    this.authToken = null;
    this.notifiedIds.clear();
    this.activeCriticalIds.clear();
    this.stop();
    if (typeof this.onCriticalCountChange === "function") {
      this.onCriticalCountChange(0);
    }
  }

  hasActiveToken() {
    return Boolean(this.authToken);
  }

  start() {
    this.stop();
    if (!this.authToken) return;
    const interval = Math.max(5000, Number(this.getPollIntervalMs()) || 15000);
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, interval);
    if (typeof this.timer.unref === "function") {
      this.timer.unref();
    }
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /**
   * Inspects alert arrays returned by `/api/v1/alerts` or `/api/v1/dashboard/summary`
   * and emits notifications for newly detected OPEN CRITICAL alerts.
   */
  inspectAlerts(alerts, { replaceActiveSet = false } = {}) {
    if (!Array.isArray(alerts)) return [];

    const openCritical = alerts.filter(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        String(item.severity || "").toUpperCase() === "CRITICAL" &&
        String(item.status || "").toUpperCase() === "OPEN",
    );

    if (replaceActiveSet) {
      this.activeCriticalIds = new Set(openCritical.map((a) => a.id));
      // Prune resolved alerts from notifiedIds so if a different critical opens later it stays fresh
      for (const seenId of Array.from(this.notifiedIds)) {
        if (!this.activeCriticalIds.has(seenId)) {
          this.notifiedIds.delete(seenId);
        }
      }
    } else {
      for (const alert of openCritical) {
        this.activeCriticalIds.add(alert.id);
      }
    }

    if (typeof this.onCriticalCountChange === "function") {
      this.onCriticalCountChange(this.activeCriticalIds.size);
    }

    const newlyDetected = [];
    for (const alert of openCritical) {
      if (!this.notifiedIds.has(alert.id)) {
        this.notifiedIds.add(alert.id);
        newlyDetected.push(alert);
      }
    }

    if (newlyDetected.length > 0 && this.isNotificationsEnabled() && typeof this.onCriticalAlerts === "function") {
      this.onCriticalAlerts(newlyDetected);
    }

    return newlyDetected;
  }

  async pollOnce() {
    if (!this.authToken || this.pollingInFlight || typeof this.fetchImpl !== "function") {
      return [];
    }
    this.pollingInFlight = true;
    try {
      const url = resolveUpstreamApiUrl(
        this.getApiBaseUrl(),
        "/api/v1/alerts?status=OPEN&severity=CRITICAL&size=10",
      );
      const response = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${this.authToken}`,
          "ngrok-skip-browser-warning": "true",
        },
      });
      if (response.status === 401) {
        this.clearAuthToken();
        return [];
      }
      if (!response.ok) {
        return [];
      }
      const payload = await response.json();
      const content = payload && payload.data && Array.isArray(payload.data.content) ? payload.data.content : [];
      return this.inspectAlerts(content, { replaceActiveSet: true });
    } catch {
      return [];
    } finally {
      this.pollingInFlight = false;
    }
  }
}

function formatCriticalNotification(alerts) {
  if (!Array.isArray(alerts) || alerts.length === 0) {
    return null;
  }
  if (alerts.length === 1) {
    const alert = alerts[0];
    const typeLabel = ALERT_TYPE_LABELS[alert.alertType] || "Cảnh báo nguy hiểm";
    return {
      title: `Nguy hiểm (CRITICAL) · ${typeLabel}`,
      body: alert.title || alert.description || "Phát hiện cảnh báo mức nguy hiểm cần kiểm tra ngay.",
    };
  }
  const latest = alerts[0];
  return {
    title: `Có ${alerts.length} cảnh báo Nguy hiểm (CRITICAL)`,
    body: `${latest.title || "Cảnh báo mới"} (+${alerts.length - 1} cảnh báo khác). Nhấn để mở màn hình Cảnh báo.`,
  };
}

module.exports = {
  CriticalAlertWatcher,
  formatCriticalNotification,
};
