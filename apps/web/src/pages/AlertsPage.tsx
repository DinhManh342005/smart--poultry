import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  Play,
  RefreshCw,
  XCircle,
} from "lucide-react";
import {
  acknowledgeAlert,
  ALERTS_CHANGED_EVENT,
  fetchAlerts,
  getDemoAlerts,
  mutateDemoAlertStatus,
  updateAlertStatus,
} from "../api/alerts";
import { ALERT_SEVERITY_LABELS, ALERT_STATUS_LABELS, ALERT_TYPE_LABELS } from "../api/labels";
import type { Alert, AlertSeverity, AlertStatus, House, PageResponse } from "../api/types";
import { api } from "../api/client";
import { alertSeverityTone, alertStatusTone } from "../components/badges";
import { SmoothNumber } from "../components/MotionPrimitives";
import { StatusBadge } from "../components/StatusBadge";
import { SlidingTabs } from "../components/SlidingTabs";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { useAuth } from "../auth/AuthContext";
import { formatRelative } from "../lib/format";
import { useAutoRefresh } from "../lib/useAutoRefresh";
import { navigate } from "../hooks/useHashRoute";
import { cn } from "../lib/utils";

type StatusFilter = "ACTIVE" | "OPEN" | "IN_PROGRESS" | "RESOLVED" | "ALL";

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "ACTIVE", label: "Cần xử lý" },
  { value: "OPEN", label: "Mới mở" },
  { value: "IN_PROGRESS", label: "Đang xử lý" },
  { value: "RESOLVED", label: "Đã xử lý" },
  { value: "ALL", label: "Tất cả" },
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

function matchesStatusFilter(alertStatus: AlertStatus, filter: StatusFilter): boolean {
  if (filter === "ALL") return true;
  if (filter === "ACTIVE") {
    return (
      alertStatus === "OPEN" || alertStatus === "ACKNOWLEDGED" || alertStatus === "IN_PROGRESS"
    );
  }
  if (filter === "RESOLVED") {
    return alertStatus === "RESOLVED" || alertStatus === "DISMISSED";
  }
  return alertStatus === filter;
}

export function AlertsPage() {
  const { isDemo, isStaffOnly, canAccessHouse } = useAuth();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ACTIVE");
  const [severity, setSeverity] = useState<AlertSeverity | "ALL">("ALL");
  const [houseFilter, setHouseFilter] = useState<string>("");
  const [demoAlerts, setDemoAlerts] = useState<Alert[]>(() => [...getDemoAlerts()]);
  const [liveAlerts, setLiveAlerts] = useState<Alert[]>([]);
  const [houseCodes, setHouseCodes] = useState<Record<string, string>>(
    isDemo ? DEMO_HOUSE_CODES : {},
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => {
    if (isDemo) {
      setDemoAlerts([...getDemoAlerts()]);
      return;
    }
    setReloadKey((key) => key + 1);
  }, [isDemo]);

  useEffect(() => {
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ alerts?: Alert[] }>).detail;
      if (isDemo) {
        setDemoAlerts(detail?.alerts ? [...detail.alerts] : [...getDemoAlerts()]);
      } else {
        setReloadKey((k) => k + 1);
      }
    };
    window.addEventListener(ALERTS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(ALERTS_CHANGED_EVENT, onChanged);
  }, [isDemo]);

  const backendStatusParam: AlertStatus | undefined =
    statusFilter === "OPEN" || statusFilter === "IN_PROGRESS" ? statusFilter : undefined;

  const filterPrefix = `${backendStatusParam ?? "ALL"}|${severity}|${houseFilter}|`;
  const queryKey = `${filterPrefix}${reloadKey}`;
  const loading = !isDemo && (loadedKey === null || !loadedKey.startsWith(filterPrefix));

  useAutoRefresh(() => setReloadKey((k) => k + 1), 10_000, !isDemo);

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    fetchAlerts({
      ...(backendStatusParam ? { status: backendStatusParam } : {}),
      ...(severity === "ALL" ? {} : { severity }),
      ...(houseFilter ? { houseId: houseFilter } : {}),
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
        if (!cancelled) setLoadedKey(queryKey);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, queryKey, backendStatusParam, severity, houseFilter]);

  useEffect(() => {
    if (isDemo) return;
    api
      .get<PageResponse<House>>("/houses?page=0&size=100")
      .then((page) => {
        const scoped = isStaffOnly
          ? page.content.filter((house) => canAccessHouse(house.id))
          : page.content;
        setHouseCodes(Object.fromEntries(scoped.map((house) => [house.id, house.code])));
      })
      .catch(() => undefined);
  }, [isDemo, isStaffOnly, canAccessHouse]);

  const rawAlerts = useMemo(() => {
    const base = isDemo ? demoAlerts : liveAlerts;
    return isStaffOnly
      ? base.filter((item) => !item.houseId || canAccessHouse(item.houseId))
      : base;
  }, [isDemo, demoAlerts, liveAlerts, isStaffOnly, canAccessHouse]);
  const alerts = useMemo(
    () =>
      rawAlerts.filter((item) => {
        if (!matchesStatusFilter(item.status, statusFilter)) return false;
        if (severity !== "ALL" && item.severity !== severity) return false;
        if (houseFilter && item.houseId !== houseFilter) return false;
        return true;
      }),
    [rawAlerts, statusFilter, severity, houseFilter],
  );

  const stats = useMemo(() => {
    const open = rawAlerts.filter((a) => a.status === "OPEN").length;
    const inProgress = rawAlerts.filter((a) => a.status === "IN_PROGRESS").length;
    const critical = rawAlerts.filter(
      (a) => a.severity === "CRITICAL" && a.status !== "RESOLVED" && a.status !== "DISMISSED",
    ).length;
    return { open, inProgress, critical };
  }, [rawAlerts]);

  const handleTransition = async (alert: Alert, nextStatus: AlertStatus | "ACK") => {
    setBusyId(alert.id);
    setError(null);
    try {
      if (isDemo) {
        const target: AlertStatus = nextStatus === "ACK" ? "ACKNOWLEDGED" : nextStatus;
        mutateDemoAlertStatus(alert.id, target);
        return;
      }
      const updated =
        nextStatus === "ACK"
          ? await acknowledgeAlert(alert.id)
          : await updateAlertStatus(alert.id, nextStatus);
      setLiveAlerts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được trạng thái cảnh báo");
    } finally {
      setBusyId(null);
    }
  };

  const houseLabel = (houseId?: string) => {
    if (!houseId) return "Toàn trại";
    const code = houseCodes[houseId];
    return code ? `Chuồng ${code}` : `Chuồng ${houseId.slice(0, 6)}`;
  };

  return (
    <div className="cine-page space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Cảnh báo
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <SmoothNumber value={stats.open} className="font-semibold text-foreground" /> mới mở ·{" "}
            <SmoothNumber value={stats.inProgress} className="font-semibold text-foreground" /> đang
            xử lý
            {stats.critical > 0 ? (
              <>
                {" · "}
                <SmoothNumber value={stats.critical} className="font-semibold text-critical" /> mức
                nguy hiểm
              </>
            ) : null}
            {isDemo ? " (dữ liệu mẫu tương tác trực tiếp)" : ""}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden />
          Làm mới
        </Button>
      </div>

      <Card className="flex flex-wrap items-center gap-2 p-3">
        <SlidingTabs
          role="group"
          ariaLabel="Lọc theo trạng thái xử lý"
          value={statusFilter}
          onChange={setStatusFilter}
          items={STATUS_FILTERS}
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="sr-only">Lọc theo chuồng</span>
            <select
              aria-label="Lọc cảnh báo theo chuồng"
              value={houseFilter}
              onChange={(e) => setHouseFilter(e.target.value)}
              className="h-9 rounded-xl border border-input bg-card/70 px-3 text-xs text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <option value="">Mọi chuồng</option>
              {Object.entries(houseCodes).map(([id, code]) => (
                <option key={id} value={id}>
                  Chuồng {code}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="sr-only">Mức độ</span>
            <select
              aria-label="Lọc cảnh báo theo mức độ"
              value={severity}
              onChange={(event) => setSeverity(event.target.value as AlertSeverity | "ALL")}
              className="h-9 rounded-xl border border-input bg-card/70 px-3 text-xs text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              {SEVERITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Card>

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
        <Card className="p-8 text-center">
          <BellRing className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-foreground">
            Không có cảnh báo trong nhóm này
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Hệ thống sẽ tạo cảnh báo khi cảm biến vượt ngưỡng cấu hình hoặc thiết bị mất kết nối.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul
            key={`alerts-${statusFilter}-${severity}-${houseFilter}`}
            className="cine-stagger divide-y divide-border/70"
          >
            {alerts.map((alert) => {
              const busy = busyId === alert.id;
              const canAct = !alert.houseId || canAccessHouse(alert.houseId);
              return (
                <li
                  key={alert.id}
                  className="flex flex-col gap-3 p-4 transition-colors duration-150 hover:bg-secondary/30 xl:flex-row xl:items-center xl:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                        alert.severity === "CRITICAL"
                          ? "border-critical/35 bg-critical/15 text-critical"
                          : alert.severity === "WARNING"
                            ? "border-attention/35 bg-attention/15 text-attention"
                            : "border-cold/35 bg-cold/15 text-cold",
                      )}
                      aria-hidden
                    >
                      <AlertTriangle className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">{alert.title}</span>
                        <StatusBadge tone={alertSeverityTone(alert.severity)}>
                          {ALERT_SEVERITY_LABELS[alert.severity]}
                        </StatusBadge>
                        <StatusBadge tone={alertStatusTone(alert.status)}>
                          {ALERT_STATUS_LABELS[alert.status]}
                        </StatusBadge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {alert.description ?? "Không có mô tả chi tiết."}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {houseLabel(alert.houseId)} · {ALERT_TYPE_LABELS[alert.alertType]} ·{" "}
                        {formatRelative(alert.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-11 xl:pl-3">
                    {alert.houseId ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/houses/${alert.houseId}`)}
                      >
                        Xem chuồng
                      </Button>
                    ) : null}
                    {canAct && alert.status === "OPEN" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => void handleTransition(alert, "ACK")}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        Xác nhận
                      </Button>
                    ) : null}
                    {canAct && (alert.status === "OPEN" || alert.status === "ACKNOWLEDGED") ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => void handleTransition(alert, "IN_PROGRESS")}
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden />
                        Nhận xử lý
                      </Button>
                    ) : null}
                    {canAct &&
                    (alert.status === "OPEN" ||
                      alert.status === "ACKNOWLEDGED" ||
                      alert.status === "IN_PROGRESS") ? (
                      <>
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleTransition(alert, "RESOLVED")}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                          Hoàn tất
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-critical"
                          disabled={busy}
                          onClick={() => void handleTransition(alert, "DISMISSED")}
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden />
                          Bỏ qua
                        </Button>
                      </>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
