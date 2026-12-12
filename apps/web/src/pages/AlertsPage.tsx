import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, BellRing, Check, RefreshCw } from "lucide-react";
import { acknowledgeAlert, DEMO_ALERTS, fetchAlerts } from "../api/alerts";
import { ALERT_SEVERITY_LABELS, ALERT_STATUS_LABELS, ALERT_TYPE_LABELS } from "../api/labels";
import type { Alert, AlertSeverity, AlertStatus, House, PageResponse } from "../api/types";
import { api } from "../api/client";
import { alertSeverityTone, alertStatusTone } from "../components/badges";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { useAuth } from "../auth/AuthContext";
import { formatRelative } from "../lib/format";
import { navigate } from "../hooks/useHashRoute";
import { cn } from "../lib/utils";

type StatusFilter = "OPEN" | "ALL" | "RESOLVED";

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "OPEN", label: "Đang mở" },
  { value: "ALL", label: "Tất cả" },
  { value: "RESOLVED", label: "Đã xử lý" },
];

const SEVERITY_OPTIONS: Array<{ value: AlertSeverity | "ALL"; label: string }> = [
  { value: "ALL", label: "Mọi mức độ" },
  { value: "CRITICAL", label: "Nguy hiểm" },
  { value: "WARNING", label: "Cảnh báo" },
  { value: "INFO", label: "Thông tin" },
];

const DEMO_HOUSE_CODES: Record<string, string> = {
  "h-a": "A",
  "h-b": "B",
  "h-c": "C",
  "h-d": "D",
};

function filterDemo(alerts: Alert[], status: StatusFilter, severity: AlertSeverity | "ALL"): Alert[] {
  return alerts.filter((alert) => {
    const statusOk =
      status === "ALL" || (status === "OPEN" ? alert.status === "OPEN" : alert.status === "RESOLVED");
    const severityOk = severity === "ALL" || alert.severity === severity;
    return statusOk && severityOk;
  });
}

export function AlertsPage() {
  const { token } = useAuth();
  const isDemo = token === "demo";

  const [status, setStatus] = useState<StatusFilter>("OPEN");
  const [severity, setSeverity] = useState<AlertSeverity | "ALL">("ALL");
  const [liveAlerts, setLiveAlerts] = useState<Alert[]>([]);
  const [houseCodes, setHouseCodes] = useState<Record<string, string>>(
    isDemo ? DEMO_HOUSE_CODES : {},
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [acknowledging, setAcknowledging] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const queryKey = `${status}|${severity}|${reloadKey}`;
  const loading = !isDemo && loadedKey !== queryKey;

  useEffect(() => {
    if (isDemo) {
      return;
    }
    let cancelled = false;
    fetchAlerts({
      ...(status === "ALL" ? {} : { status: status as AlertStatus }),
      ...(severity === "ALL" ? {} : { severity }),
      page: 0,
      size: 100,
    })
      .then((page) => {
        if (!cancelled) {
          setLiveAlerts(page.content);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách cảnh báo");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedKey(queryKey);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, queryKey, status, severity]);

  const alerts = useMemo(
    () => (isDemo ? filterDemo(DEMO_ALERTS, status, severity) : liveAlerts),
    [isDemo, liveAlerts, status, severity],
  );

  useEffect(() => {
    if (isDemo) {
      return;
    }
    api
      .get<PageResponse<House>>("/houses?page=0&size=100")
      .then((page) => {
        setHouseCodes(Object.fromEntries(page.content.map((house) => [house.id, house.code])));
      })
      .catch(() => {
        // Mã chuồng chỉ là lớp hiển thị; lỗi này không chặn danh sách cảnh báo.
      });
  }, [isDemo]);

  const openCount = useMemo(() => alerts.filter((alert) => alert.status === "OPEN").length, [alerts]);

  const handleAcknowledge = async (alert: Alert) => {
    if (isDemo) {
      return;
    }
    setAcknowledging(alert.id);
    try {
      const updated = await acknowledgeAlert(alert.id);
      setLiveAlerts((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xác nhận được cảnh báo");
    } finally {
      setAcknowledging(null);
    }
  };

  const houseLabel = (houseId?: string) => {
    if (!houseId) {
      return "Toàn trại";
    }
    const code = houseCodes[houseId];
    return code ? `Chuồng ${code}` : `Chuồng ${houseId.slice(0, 6)}`;
  };

  return (
    <div className="cine-page space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">Cảnh báo</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isDemo
              ? "Đang xem dữ liệu mẫu — không kết nối backend."
              : `Ưu tiên xử lý cảnh báo mới nhất. ${openCount} cảnh báo đang mở trong danh sách này.`}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden />
          Làm mới
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card p-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo trạng thái">
          {STATUS_FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={status === option.value}
              onClick={() => setStatus(option.value)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
                status === option.value
                  ? "border-primary/60 bg-primary/15 text-primary-text"
                  : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <span className="sr-only">Mức độ</span>
          <select
            value={severity}
            onChange={(event) => setSeverity(event.target.value as AlertSeverity | "ALL")}
            className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground"
          >
            {SEVERITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
        >
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={reload}>
            Thử lại
          </Button>
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Đang tải cảnh báo…
        </div>
      ) : alerts.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-8 text-center">
          <BellRing className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-foreground">
            {status === "OPEN" ? "Không có cảnh báo đang mở" : "Chưa có cảnh báo nào"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {status === "OPEN"
              ? "Hệ thống sẽ tạo cảnh báo khi nhiệt độ vượt ngưỡng hoặc thiết bị mất kết nối."
              : "Thử đổi bộ lọc trạng thái hoặc mức độ để xem các cảnh báo cũ."}
          </p>
        </div>
      ) : (
        <ul
          key={`alerts-${status}-${severity}`}
          className="cine-stagger divide-y divide-border overflow-hidden rounded-md border border-border bg-card"
        >
          {alerts.map((alert) => (
            <li
              key={alert.id}
              className="flex flex-col gap-2 p-4 transition-colors duration-150 hover:bg-secondary/30 sm:flex-row sm:items-start"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span
                  className={cn(
                    "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                    alert.severity === "CRITICAL"
                      ? "bg-critical/15 text-critical"
                      : alert.severity === "WARNING"
                        ? "bg-attention/15 text-attention"
                        : "bg-muted text-muted-foreground",
                  )}
                  aria-hidden
                >
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{alert.title}</span>
                    <StatusBadge tone={alertSeverityTone(alert.severity)}>
                      {ALERT_SEVERITY_LABELS[alert.severity]}
                    </StatusBadge>
                    <StatusBadge tone={alertStatusTone(alert.status)}>
                      {ALERT_STATUS_LABELS[alert.status]}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{alert.description ?? "Không có mô tả."}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {houseLabel(alert.houseId)} · {ALERT_TYPE_LABELS[alert.alertType]} ·{" "}
                    {formatRelative(alert.createdAt)}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 sm:pl-2">
                {alert.houseId ? (
                  <Button variant="ghost" size="sm" onClick={() => navigate(`/houses/${alert.houseId}`)}>
                    Xem chuồng
                  </Button>
                ) : null}
                {alert.status === "OPEN" && !isDemo ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={acknowledging === alert.id}
                    onClick={() => void handleAcknowledge(alert)}
                  >
                    <Check className="h-4 w-4" aria-hidden />
                    Xác nhận
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
