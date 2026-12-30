import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Bird,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Cpu,
  Download,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Warehouse,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  completeCareSchedule,
  DEMO_CARE_SCHEDULES,
  fetchCareSchedules,
} from "../api/care";
import {
  fetchHouseRecommendations,
  getDemoRecommendations,
  RECOMMENDATIONS_CHANGED_EVENT,
  recommendationStatus,
  recommendationSummary,
} from "../api/control";
import type { CareSchedule, ControlDecision } from "../api/types";
import type {
  AlertItem,
  ChartPoint,
  DashboardModel,
  HouseStatus,
  SeriesSet,
} from "../api/dashboard";
import { formatVn, minutesSince } from "../api/dashboard";
import { useAuth } from "../auth/AuthContext";
import { useDashboard } from "../hooks/useDashboard";
import {
  DASHBOARD_WIDGETS,
  type DashboardWidgetId,
  type DashboardWidgetVisibility,
  useDashboardWidgets,
} from "../lib/dashboardPrefs";
import { cn } from "../lib/utils";
import { TEMP_LEVEL_LABELS, type TempLevel } from "../lib/temperature";
import { buildSmoothPath, pickLabelIndices, seriesSpanHours, takeWindow } from "../lib/chart";
import { useInViewOnce } from "../lib/useInViewOnce";
import { usePathDraw } from "../lib/usePathDraw";
import { useMotionPreference } from "../lib/motion";
import { useAutoRefresh } from "../lib/useAutoRefresh";
import { Badge } from "../components/ui/badge";
import { AnimatedProgressBar, CountUpValue, SmoothNumber } from "../components/MotionPrimitives";
import { SlidingTabs } from "../components/SlidingTabs";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";

const LEVEL_VARIANT: Record<TempLevel, "normal" | "warning" | "critical" | "cold"> = {
  normal: "normal",
  attention: "warning",
  critical: "critical",
  cold: "cold",
};

const STAGE_LABELS: Record<"BROODING" | "GROWING" | "FINISHING", string> = {
  BROODING: "Úm",
  GROWING: "Sinh trưởng",
  FINISHING: "Vỗ béo",
};

export function DashboardPage() {
  const { user, isStaffOnly } = useAuth();
  const { status, model, error, source, refreshing, loadLive, loadDemo, refresh } = useDashboard();
  const [selectedHouseId, setSelectedHouseId] = useState<string | null>(null);
  const { visibility, visibleCount, totalCount, isDefault, toggleWidget, resetWidgets } =
    useDashboardWidgets(user?.username);

  useAutoRefresh(refresh, 10_000, source === "live" && status !== "loading" && status !== "error");

  if (status === "loading") {
    return <DashboardSkeleton />;
  }
  if (status === "error") {
    return <DashboardError message={error} onRetry={loadLive} onDemo={loadDemo} />;
  }
  if (status === "empty" || !model) {
    return <DashboardEmpty onDemo={loadDemo} isStaffOnly={isStaffOnly} />;
  }

  const withData = model.seriesSets.filter((set) => set.sampleCount > 0);
  const activeHouseId =
    model.seriesSets.find((set) => set.houseId === selectedHouseId)?.houseId ??
    withData[0]?.houseId ??
    model.seriesSets[0]?.houseId ??
    model.houses[0]?.id ??
    null;

  const showRow2 = visibility.envChart || visibility.riskGauge;
  const showRow3 = visibility.farmMap || visibility.recentAlerts;
  const showRow4 = visibility.flockProgress || visibility.aiRecommendations;

  return (
    <div className="space-y-6 motion-safe-fade">
      {source === "demo" ? <DemoBanner /> : null}

      {/* Header row — matching demoUI.html + Tuỳ chỉnh hiển thị theo người dùng */}
      <DashboardHeader
        model={model}
        refreshing={refreshing}
        onRefresh={refresh}
        visibility={visibility}
        visibleCount={visibleCount}
        totalCount={totalCount}
        isDefault={isDefault}
        onToggleWidget={toggleWidget}
        onResetWidgets={resetWidgets}
      />

      {visibleCount === 0 ? (
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-primary/30 bg-primary/14 text-primary-text">
            <SlidersHorizontal className="h-5 w-5" aria-hidden />
          </div>
          <h2 className="mt-3 text-base font-bold text-foreground">
            Bạn đang ẩn toàn bộ các khối trên Bảng điều khiển
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Bật lại những mục cần theo dõi trong nút <strong>Tuỳ chỉnh</strong> hoặc khôi phục bố
            cục ban đầu.
          </p>
          <div className="mt-4 flex justify-center">
            <Button type="button" onClick={resetWidgets}>
              <RotateCcw className="h-4 w-4" aria-hidden />
              Đặt lại giao diện mặc định
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Row 1: 4 Unified Frosted Glass KPI Cards */}
      {visibility.kpi ? (
        <div data-tour="kpi">
          <StatGrid model={model} />
        </div>
      ) : null}

      {/* Row 2: Environment Chart + AI Risk Gauge (tự giãn full hàng nếu ẩn 1 bên) */}
      {showRow2 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {visibility.envChart ? (
            <div
              data-tour="env-chart"
              className={visibility.riskGauge ? "lg:col-span-2" : "lg:col-span-3"}
            >
              <TempChartCard
                model={model}
                selectedHouseId={activeHouseId}
                onSelectHouse={setSelectedHouseId}
              />
            </div>
          ) : null}
          {visibility.riskGauge ? (
            <div data-tour="risk-gauge" className={visibility.envChart ? undefined : "lg:col-span-3"}>
              <RiskGaugeCard model={model} selectedHouseId={activeHouseId} />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Row 3: Farm Map 2x2 + Recent Alerts (tự giãn full hàng nếu ẩn 1 bên) */}
      {showRow3 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {visibility.farmMap ? (
            <div
              data-tour="farm-map"
              className={visibility.recentAlerts ? "lg:col-span-2" : "lg:col-span-3"}
            >
              <FarmMapCard houses={model.houses} />
            </div>
          ) : null}
          {visibility.recentAlerts ? (
            <div className={visibility.farmMap ? undefined : "lg:col-span-3"}>
              <RecentAlertsCard alerts={model.alerts} houses={model.houses} />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Row 4: Flock Progress + AI Recommendations (tự giãn full hàng nếu ẩn 1 bên) */}
      {showRow4 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {visibility.flockProgress ? (
            <div className={visibility.aiRecommendations ? "lg:col-span-2" : "lg:col-span-3"}>
              <FlockLifecycleOverviewCard houses={model.houses} />
            </div>
          ) : null}
          {visibility.aiRecommendations ? (
            <div className={visibility.flockProgress ? undefined : "lg:col-span-3"}>
              <AiRecommendationCard model={model} isDemo={source === "demo"} />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Row 5: Today's Care & Vaccination Checklist */}
      {visibility.careChecklist ? (
        <div data-tour="care-checklist">
          <CareChecklistCard houses={model.houses} isDemo={source === "demo"} />
        </div>
      ) : null}
    </div>
  );
}

function DemoBanner() {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-attention/40 bg-attention/10 px-4 py-2.5 text-sm font-medium text-attention">
      <FlaskConical className="h-4 w-4 shrink-0" aria-hidden />
      <span>Đang xem dữ liệu mẫu mô phỏng — không kết nối backend thật.</span>
    </div>
  );
}

function DashboardHeader({
  model,
  refreshing,
  onRefresh,
  visibility,
  visibleCount,
  totalCount,
  isDefault,
  onToggleWidget,
  onResetWidgets,
}: {
  model: DashboardModel;
  refreshing: boolean;
  onRefresh: () => void;
  visibility: DashboardWidgetVisibility;
  visibleCount: number;
  totalCount: number;
  isDefault: boolean;
  onToggleWidget: (id: DashboardWidgetId) => void;
  onResetWidgets: () => void;
}) {
  const minutes = minutesSince(model.updatedAt);
  const updatedLabel =
    minutes === null
      ? "Chưa đồng bộ"
      : minutes <= 1
        ? "Vừa cập nhật"
        : `Cập nhật ${minutes} phút trước`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Tổng quan trang trại</h1>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted-foreground">
          <span>{model.farm?.name ?? "SmartPoultry"}</span>
          {model.farm?.address ? <span>· {model.farm.address}</span> : null}
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {updatedLabel}
          </span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <DashboardCustomizeControl
          visibility={visibility}
          visibleCount={visibleCount}
          totalCount={totalCount}
          isDefault={isDefault}
          onToggleWidget={onToggleWidget}
          onResetWidgets={onResetWidgets}
        />
        <a
          href="#/reports"
          className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-border bg-card/80 px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-secondary"
        >
          <Download className="h-4 w-4" aria-hidden />
          Xuất báo cáo
        </a>
        <Button type="button" onClick={onRefresh} disabled={refreshing} aria-label="Làm mới số liệu">
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} aria-hidden />
          Làm mới
        </Button>
      </div>
    </div>
  );
}

function DashboardCustomizeControl({
  visibility,
  visibleCount,
  totalCount,
  isDefault,
  onToggleWidget,
  onResetWidgets,
}: {
  visibility: DashboardWidgetVisibility;
  visibleCount: number;
  totalCount: number;
  isDefault: boolean;
  onToggleWidget: (id: DashboardWidgetId) => void;
  onResetWidgets: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [anchorPos, setAnchorPos] = useState<{ top: number; right: number }>({
    top: 120,
    right: 24,
  });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const updateAnchor = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    setAnchorPos({
      top: Math.round(rect.bottom + 8),
      right: Math.max(12, Math.round(viewportWidth - rect.right)),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updateAnchor();
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !panelRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("resize", updateAnchor);
    window.addEventListener("scroll", updateAnchor, true);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", updateAnchor);
      window.removeEventListener("scroll", updateAnchor, true);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, updateAnchor]);

  const popover =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Tuỳ chỉnh các khối trên Bảng điều khiển"
            style={{ top: anchorPos.top, right: anchorPos.right }}
            className="glass-popover motion-safe-fade fixed z-50 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border sm:w-96"
          >
            <div className="border-b border-border/80 px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-foreground">Tuỳ chỉnh Bảng điều khiển</span>
                <span className="rounded-full bg-primary/14 px-2 py-0.5 text-[11px] font-semibold text-primary-text tabular">
                  {visibleCount}/{totalCount} mục
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Ẩn bớt các khối không cần kiểm tra thường xuyên; cài đặt tự lưu riêng theo tài khoản.
              </p>
            </div>

            <ul className="max-h-[340px] divide-y divide-border/55 overflow-y-auto px-2 py-1.5">
              {DASHBOARD_WIDGETS.map((widget) => {
                const checked = visibility[widget.id];
                return (
                  <li key={widget.id}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      onClick={() => onToggleWidget(widget.id)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-secondary/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-foreground">
                          {widget.label}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {widget.description}
                        </div>
                      </div>
                      <span
                        aria-hidden
                        className={cn(
                          "inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200",
                          checked ? "bg-primary" : "bg-border",
                        )}
                      >
                        <span
                          className={cn(
                            "h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200",
                            checked ? "translate-x-4" : "translate-x-0",
                          )}
                        />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-center justify-between gap-2 border-t border-border/80 px-3.5 py-2.5">
              <button
                type="button"
                disabled={isDefault}
                onClick={onResetWidgets}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card/80 px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/45 hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-45"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                Đặt lại mặc định
              </button>
              <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
                Xong
              </Button>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (!open) updateAnchor();
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 text-sm font-medium shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          !isDefault
            ? "border-primary/50 bg-primary/14 text-primary-text hover:bg-primary/20"
            : "border-border bg-card/80 text-foreground hover:bg-secondary",
        )}
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden />
        <span>Tuỳ chỉnh</span>
        {!isDefault ? (
          <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[11px] font-bold leading-none tabular">
            {visibleCount}/{totalCount}
          </span>
        ) : null}
      </button>
      {popover}
    </>
  );
}

type KpiTone = "primary" | "cold" | "attention" | "critical" | "normal";

const KPI_TONE_STYLES: Record<
  KpiTone,
  { medallion: string; aura: string; accentBar: string; accentGlow: string; value: string }
> = {
  primary: {
    medallion: "border-primary/25 bg-primary/14 text-primary-text",
    aura: "bg-[radial-gradient(80%_80%_at_100%_0%,rgb(245_158_11_/_0.14),transparent_70%)]",
    accentBar: "bg-primary",
    accentGlow: "bg-[radial-gradient(72%_100%_at_50%_0%,rgb(245_158_11_/_0.32),transparent_72%)]",
    value: "text-foreground",
  },
  cold: {
    medallion: "border-cold/25 bg-cold/14 text-cold",
    aura: "bg-[radial-gradient(80%_80%_at_100%_0%,rgb(59_130_246_/_0.14),transparent_70%)]",
    accentBar: "bg-cold",
    accentGlow: "bg-[radial-gradient(72%_100%_at_50%_0%,rgb(59_130_246_/_0.32),transparent_72%)]",
    value: "text-foreground",
  },
  attention: {
    medallion: "border-attention/30 bg-attention/14 text-attention",
    aura: "bg-[radial-gradient(80%_80%_at_100%_0%,rgb(245_158_11_/_0.16),transparent_70%)]",
    accentBar: "bg-attention",
    accentGlow: "bg-[radial-gradient(72%_100%_at_50%_0%,rgb(245_158_11_/_0.34),transparent_72%)]",
    value: "text-attention",
  },
  critical: {
    medallion: "border-critical/30 bg-critical/14 text-critical",
    aura: "bg-[radial-gradient(80%_80%_at_100%_0%,rgb(239_68_68_/_0.16),transparent_70%)]",
    accentBar: "bg-critical",
    accentGlow: "bg-[radial-gradient(72%_100%_at_50%_0%,rgb(239_68_68_/_0.34),transparent_72%)]",
    value: "text-critical",
  },
  normal: {
    medallion: "border-normal/25 bg-normal/14 text-normal",
    aura: "bg-[radial-gradient(80%_80%_at_100%_0%,rgb(16_185_129_/_0.14),transparent_70%)]",
    accentBar: "bg-normal",
    accentGlow: "bg-[radial-gradient(72%_100%_at_50%_0%,rgb(16_185_129_/_0.32),transparent_72%)]",
    value: "text-foreground",
  },
};

function StatGrid({ model }: { model: DashboardModel }) {
  const alertTone: KpiTone = model.counts.openAlerts > 0 ? "critical" : "normal";
  const activeDataHouses = model.houses.filter((h) => h.dataState !== "no-data").length;

  const cards: Array<{
    href: string;
    label: string;
    value: number;
    sub: ReactNode;
    tone: KpiTone;
    icon: LucideIcon;
  }> = [
    {
      href: "#/farms",
      label: "Khu vực chuồng",
      value: model.counts.totalHouses,
      sub: (
        <>
          <SmoothNumber value={activeDataHouses} duration={780} delay={60} /> đang gửi dữ liệu
        </>
      ),
      tone: "primary",
      icon: Warehouse,
    },
    {
      href: "#/flocks",
      label: "Lứa nuôi hoạt động",
      value: model.counts.activeFlocks,
      sub: (
        <>
          Tổng <SmoothNumber value={model.flockSummary.birds} duration={960} delay={130} /> con đang
          nuôi
        </>
      ),
      tone: "cold",
      icon: Bird,
    },
    {
      href: "#/alerts",
      label: "Cảnh báo đang mở",
      value: model.counts.openAlerts,
      sub: model.counts.openAlerts > 0 ? "Cần kiểm tra & tiếp nhận" : "Tất cả trong ngưỡng an toàn",
      tone: alertTone,
      icon: AlertTriangle,
    },
    {
      href: "#/iot",
      label: "Thiết bị trực tuyến",
      value: model.counts.onlineDevices,
      sub: "Cảm biến & điều khiển",
      tone: "normal",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((item, index) => {
        const Icon = item.icon;
        const tone = KPI_TONE_STYLES[item.tone];
        const delayMs = index * 85;
        const delayStyle = { "--kpi-delay": `${delayMs}ms` } as CSSProperties;
        return (
          <a
            key={item.href}
            href={item.href}
            className="glass-surface cine-interactive group relative block overflow-hidden rounded-2xl border p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div aria-hidden className={cn("pointer-events-none absolute inset-0", tone.aura)} />
            {/* Quầng sáng glow dịu phía dưới đường kẻ đỉnh, nở sáng đồng bộ khi đường kẻ & số chạy */}
            <span
              aria-hidden
              style={delayStyle}
              className={cn(
                "kpi-accent-glow pointer-events-none absolute inset-x-0 top-0 h-10 transition-opacity duration-300 group-hover:opacity-80",
                tone.accentGlow,
              )}
            />
            {/* Đường kẻ màu kéo dài sát 2 mép để bo góc rounded-2xl của thẻ cắt vát tự nhiên */}
            <span
              aria-hidden
              style={delayStyle}
              className={cn(
                "kpi-accent-bar pointer-events-none absolute inset-x-0 top-0 h-[2px]",
                tone.accentBar,
              )}
            />
            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-muted-foreground">{item.label}</div>
                <div
                  style={delayStyle}
                  className={cn(
                    "kpi-value-enter mt-2 font-mono text-3xl font-bold leading-none tabular",
                    tone.value,
                  )}
                >
                  <SmoothNumber value={item.value} duration={860} delay={delayMs} />
                </div>
                <div className="mt-2 truncate text-xs text-muted-foreground">{item.sub}</div>
              </div>
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105",
                  tone.medallion,
                )}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </div>
            </div>
          </a>
        );
      })}
    </div>
  );
}

function RiskGaugeCard({
  model,
  selectedHouseId,
}: {
  model: DashboardModel;
  selectedHouseId: string | null;
}) {
  const [gaugeRef, gaugeInView] = useInViewOnce<HTMLDivElement>(0.15);
  const { score, label } = model.risk;
  const strokeColor =
    score >= 70 ? "var(--critical)" : score >= 40 ? "var(--attention)" : "var(--normal)";
  const toneClass = score >= 70 ? "text-critical" : score >= 40 ? "text-attention" : "text-normal";
  const badgeVariant = score >= 70 ? "critical" : score >= 40 ? "attention" : "normal";

  const clamped = Math.min(100, Math.max(0, score));
  const cx = 90;
  const cy = 86;
  const r = 68;
  const startX = cx - r;
  const trackPath = `M ${startX} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const ratio = clamped / 100;
  const theta = Math.PI * (1 - ratio);
  const endX = cx + r * Math.cos(theta);
  const endY = cy - r * Math.sin(theta);
  const activePath =
    clamped > 0 ? `M ${startX} ${cy} A ${r} ${r} 0 0 1 ${endX.toFixed(2)} ${endY.toFixed(2)}` : "";

  const { pathRef, dotRef } = usePathDraw({
    pathD: activePath,
    endPoint: { x: endX, y: endY },
    animate: gaugeInView && clamped > 0,
    duration: 800,
    delay: 80,
  });

  const primaryHouse =
    model.houses.find((h) => h.id === selectedHouseId) ??
    model.houses.find((h) => h.temp !== null) ??
    model.houses[0] ??
    null;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="font-bold">Đánh giá rủi ro AI</CardTitle>
        <p className="text-xs text-muted-foreground">Tổng hợp từ IoT + Camera + Dữ liệu đàn</p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <div ref={gaugeRef} className="flex flex-1 flex-col items-center justify-center py-3">
          <div className="relative h-[104px] w-[180px]">
            <svg
              viewBox="0 0 180 104"
              className="block h-full w-full overflow-visible"
              role="img"
              aria-label={`Chỉ số rủi ro ${clamped} trên 100`}
            >
              <path
                d={trackPath}
                fill="none"
                stroke="var(--border)"
                strokeWidth={12}
                strokeLinecap="round"
              />
              {clamped > 0 ? (
                <>
                  <path
                    ref={pathRef}
                    d={activePath}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={12}
                    strokeLinecap="round"
                  />
                  <g ref={dotRef} transform={`translate(${endX.toFixed(2)} ${endY.toFixed(2)})`}>
                    <circle cx={0} cy={0} r={6.5} fill={strokeColor} opacity={0.25} />
                    <circle cx={0} cy={0} r={3.8} fill={strokeColor} />
                  </g>
                </>
              ) : null}
            </svg>
            <div className="pointer-events-none absolute inset-x-0 bottom-2 flex flex-col items-center leading-none">
              <span className={cn("font-mono text-4xl font-bold tabular", toneClass)}>
                <CountUpValue value={clamped} />
              </span>
              <span className="mt-1 text-xs font-medium text-muted-foreground">/ 100</span>
            </div>
          </div>

          <div className="mt-3">
            <Badge variant={badgeVariant} className="px-3.5 py-1 text-xs font-bold">
              {label}
            </Badge>
          </div>
        </div>

        <div className="space-y-1.5 border-t border-border pt-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Nhiệt độ ({primaryHouse?.code ?? "—"}):</span>
            <span
              className={cn(
                "font-mono font-semibold tabular",
                primaryHouse?.level === "critical"
                  ? "text-critical"
                  : primaryHouse?.level === "attention"
                    ? "text-warning"
                    : primaryHouse?.level === "cold"
                      ? "text-cold"
                      : "text-normal",
              )}
            >
              <SmoothNumber
                value={primaryHouse?.temp ?? null}
                decimals={1}
                suffix="°C"
                reactiveDuration={560}
              />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Độ ẩm:</span>
            <span
              className={cn(
                "font-mono font-semibold tabular",
                primaryHouse?.humidity !== null &&
                  primaryHouse?.humidity !== undefined &&
                  primaryHouse.humidity >= 75
                  ? "text-warning"
                  : "text-foreground",
              )}
            >
              <SmoothNumber
                value={
                  primaryHouse?.humidity !== null && primaryHouse?.humidity !== undefined
                    ? Math.round(primaryHouse.humidity)
                    : null
                }
                suffix="%"
                reactiveDuration={560}
              />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Không khí (NH₃):</span>
            <span
              className={cn(
                "font-mono font-semibold tabular",
                primaryHouse?.nh3 !== null &&
                  primaryHouse?.nh3 !== undefined &&
                  primaryHouse.nh3 >= 20
                  ? "text-warning"
                  : "text-normal",
              )}
            >
              <SmoothNumber
                value={
                  primaryHouse?.nh3 !== null && primaryHouse?.nh3 !== undefined
                    ? Math.round(primaryHouse.nh3)
                    : null
                }
                suffix=" ppm"
                reactiveDuration={560}
              />
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function houseSubtitle(house: HouseStatus): string {
  const sameAsCode = house.name.trim().toLowerCase() === house.code.trim().toLowerCase();
  if (!sameAsCode && house.name.trim().length > 0) {
    return house.name.trim();
  }
  if (house.flock) {
    return `${STAGE_LABELS[house.flock.stage]} · Ngày ${house.flock.ageInDays}/42`;
  }
  return "Chuồng đang trống";
}

function FarmMapCard({ houses }: { houses: HouseStatus[] }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="font-bold">Sơ đồ trang trại</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Trạng thái môi trường và quy mô đàn theo từng chuồng
          </p>
        </div>
        <a
          href="#/farms"
          className="shrink-0 whitespace-nowrap text-xs font-semibold text-primary-text hover:underline"
        >
          Quản lý →
        </a>
      </CardHeader>
      <CardContent className="flex-1">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {houses.map((house) => {
            const level = house.level;
            const cardTone =
              level === "critical"
                ? "border-critical/45 bg-critical/10 hover:border-critical/70"
                : level === "attention"
                  ? "border-warning/40 bg-warning/8 hover:border-warning/65"
                  : level === "cold"
                    ? "border-cold/35 bg-cold/8 hover:border-cold/60"
                    : level === "normal"
                      ? "border-normal/35 bg-normal/8 hover:border-normal/60"
                      : "border-border bg-secondary/40 hover:border-foreground/25";
            const tempTone =
              level === "critical"
                ? "text-critical"
                : level === "attention"
                  ? "text-warning"
                  : level === "cold"
                    ? "text-cold"
                    : level === "normal"
                      ? "text-normal"
                      : "text-foreground";
            const nh3High = house.nh3 !== null && house.nh3 >= 20;

            return (
              <a
                key={house.id}
                href={`#/houses/${house.id}`}
                className={cn(
                  "flex flex-col justify-between rounded-xl border p-4 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  cardTone,
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-foreground">{house.code}</div>
                      <div className="mt-0.5 truncate text-xs text-muted-foreground">
                        {houseSubtitle(house)}
                      </div>
                    </div>
                    {level ? (
                      <Badge variant={LEVEL_VARIANT[level]} className="px-2.5 py-0.5 text-[11px]">
                        {TEMP_LEVEL_LABELS[level]}
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="px-2.5 py-0.5 text-[11px]">
                        Chờ dữ liệu
                      </Badge>
                    )}
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
                    <div className="glass-inset rounded-xl px-2 py-2">
                      <div className="text-[11px] text-muted-foreground">Nhiệt độ</div>
                      <div className={cn("mt-0.5 font-mono text-sm font-bold tabular", tempTone)}>
                        <SmoothNumber value={house.temp} decimals={1} suffix="°C" />
                      </div>
                    </div>
                    <div className="glass-inset rounded-xl px-2 py-2">
                      <div className="text-[11px] text-muted-foreground">Độ ẩm</div>
                      <div className="mt-0.5 font-mono text-sm font-bold text-foreground tabular">
                        <SmoothNumber
                          value={house.humidity !== null ? Math.round(house.humidity) : null}
                          suffix="%"
                        />
                      </div>
                    </div>
                    <div className="glass-inset rounded-xl px-2 py-2">
                      <div className="text-[11px] text-muted-foreground">Khí NH₃</div>
                      <div
                        className={cn(
                          "mt-0.5 font-mono text-sm font-bold tabular",
                          nh3High ? "text-warning" : "text-foreground",
                        )}
                      >
                        <SmoothNumber
                          value={house.nh3 !== null ? Math.round(house.nh3) : null}
                          suffix=" ppm"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                  <span className="whitespace-nowrap font-medium text-muted-foreground tabular">
                    {house.flock
                      ? `${house.flock.currentCount.toLocaleString("vi-VN")} con`
                      : "Chưa nhập đàn"}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-primary-text">
                    Chi tiết
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function RecentAlertsCard({ alerts, houses }: { alerts: AlertItem[]; houses: HouseStatus[] }) {
  const attentionHouses = houses.filter(
    (house) => house.level === "attention" || house.level === "critical",
  );

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="font-bold">Cảnh báo gần đây</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {alerts.length > 0 ? `${alerts.length} cảnh báo cần theo dõi` : "Trạng thái an toàn"}
          </p>
        </div>
        <a
          href="#/alerts"
          className="shrink-0 whitespace-nowrap text-xs font-semibold text-primary-text hover:underline"
        >
          Xem tất cả →
        </a>
      </CardHeader>
      <CardContent className="flex-1">
        {alerts.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/30 p-6 text-center">
            <ShieldCheck className="h-8 w-8 text-normal" aria-hidden />
            <p className="mt-2 text-sm font-semibold text-foreground">Không có cảnh báo đang mở</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {attentionHouses.length === 0
                ? "Tất cả chuồng nuôi đang nằm trong ngưỡng nhiệt độ cấu hình."
                : `${attentionHouses.length} chuồng vượt ngưỡng nhưng chưa sinh cảnh báo: ${attentionHouses.map((h) => h.code).join(", ")}.`}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {alerts.slice(0, 5).map((alert) => {
              const isCritical = alert.severity === "critical";
              const isAttention = alert.severity === "attention";
              return (
                <a
                  key={alert.id}
                  href="#/alerts"
                  className="-mx-2 flex items-start gap-3 rounded-xl px-2 py-3 transition-colors first:pt-1 last:pb-1 hover:bg-secondary/50"
                >
                  <div
                    className={cn(
                      "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                      isCritical
                        ? "border-critical/45 bg-critical/18 text-critical"
                        : isAttention
                          ? "border-warning/35 bg-warning/14 text-warning"
                          : "border-cold/30 bg-cold/14 text-cold",
                    )}
                  >
                    <AlertTriangle className="h-4 w-4" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold leading-snug text-foreground">
                        {alert.title}
                      </span>
                      <Badge variant={isCritical ? "critical" : isAttention ? "warning" : "cold"}>
                        {isCritical ? "Nguy hiểm" : isAttention ? "Cảnh báo" : "Thông tin"}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {alert.description}
                    </p>
                    <div className="mt-1 text-[11px] text-muted-foreground">
                      {alert.minutesAgo <= 1 ? "Vừa xảy ra" : `${alert.minutesAgo} phút trước`} ·{" "}
                      {alert.houseCode}
                    </div>
                  </div>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </a>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FlockLifecycleOverviewCard({ houses }: { houses: HouseStatus[] }) {
  const [listRef, listInView] = useInViewOnce<HTMLDivElement>(0.2);
  const activeFlocks = houses
    .filter((house) => house.flock !== null)
    .map((house) => ({ houseCode: house.code, flock: house.flock! }));

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="font-bold">Tiến độ lứa nuôi (Chu kỳ 42 ngày)</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Theo dõi ngày tuổi, giai đoạn sinh trưởng và tỷ lệ sống
          </p>
        </div>
        <a
          href="#/flocks"
          className="shrink-0 whitespace-nowrap text-xs font-semibold text-primary-text hover:underline"
        >
          Quản lý đàn →
        </a>
      </CardHeader>
      <CardContent className="flex-1">
        {activeFlocks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-secondary/30 p-6 text-center text-sm text-muted-foreground">
            Hiện chưa có đàn gà nào ở trạng thái đang nuôi.
          </div>
        ) : (
          <div ref={listRef} className="divide-y divide-border/60">
            {activeFlocks.map(({ houseCode, flock }, index) => {
              const pct = Math.min(100, Math.max(4, Math.round((flock.ageInDays / 42) * 100)));
              const survivalNum =
                flock.initialCount > 0 ? (flock.currentCount / flock.initialCount) * 100 : null;
              const delayMs = index * 100;
              return (
                <a
                  key={flock.id}
                  href={`#/flocks/${flock.id}`}
                  className="-mx-2 block rounded-xl px-2.5 py-3.5 transition-colors first:pt-1.5 last:pb-1.5 hover:bg-secondary/50"
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-semibold text-foreground">
                      {houseCode} · <span className="font-mono">{flock.code}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-primary-text tabular">
                      {STAGE_LABELS[flock.stage]} · Ngày{" "}
                      <SmoothNumber
                        value={flock.ageInDays}
                        active={listInView}
                        delay={delayMs}
                        duration={900}
                      />
                      /42
                    </span>
                  </div>
                  <AnimatedProgressBar
                    percent={pct}
                    active={listInView}
                    delayMs={delayMs}
                    durationMs={900}
                    sheen
                    trackClassName="mt-2.5 h-2 w-full rounded-full"
                    barClassName={cn(
                      "rounded-full",
                      flock.stage === "BROODING"
                        ? "gradient-primary"
                        : flock.stage === "GROWING"
                          ? "bg-cold"
                          : "bg-normal",
                    )}
                  />
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground tabular">
                    <span className="whitespace-nowrap">
                      {flock.currentCount.toLocaleString("vi-VN")} /{" "}
                      {flock.initialCount.toLocaleString("vi-VN")} con
                    </span>
                    <span className="whitespace-nowrap font-semibold text-normal">
                      Tỷ lệ sống{" "}
                      {survivalNum !== null ? (
                        <SmoothNumber
                          value={survivalNum}
                          decimals={1}
                          suffix="%"
                          active={listInView}
                          delay={delayMs}
                          duration={900}
                        />
                      ) : (
                        "—"
                      )}
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface ChecklistEntry {
  schedule: CareSchedule;
  houseCode: string;
}

const CARE_TYPE_LABELS: Record<CareSchedule["type"], string> = {
  FEEDING: "Cho ăn",
  WATERING: "Nước uống",
  CLEANING: "Vệ sinh",
  DISINFECTION: "Sát trùng",
  WEIGHING: "Cân mẫu",
  VACCINATION: "Tiêm phòng",
  INSPECTION: "Kiểm tra",
  OTHER: "Khác",
};

const CHECKLIST_STORAGE_KEY = "sp-care-checklist-v1";

function todayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function loadChecklistOverrides(): Record<string, CareSchedule["status"]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      date?: string;
      overrides?: Record<string, CareSchedule["status"]>;
    };
    if (parsed.date !== todayDateKey() || !parsed.overrides) return {};
    return parsed.overrides;
  } catch {
    return {};
  }
}

function saveChecklistOverrides(overrides: Record<string, CareSchedule["status"]>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CHECKLIST_STORAGE_KEY,
      JSON.stringify({ date: todayDateKey(), overrides }),
    );
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

const DEMO_SCHEDULE_BASE_STATUS: Record<string, CareSchedule["status"]> = Object.fromEntries(
  Object.values(DEMO_CARE_SCHEDULES)
    .flat()
    .map((schedule) => [schedule.id, schedule.status]),
);

function uncompletedDemoStatus(scheduleId: string): CareSchedule["status"] {
  const base = DEMO_SCHEDULE_BASE_STATUS[scheduleId];
  return base === "OVERDUE" ? "OVERDUE" : "PENDING";
}

function buildInitialDemoChecklist(): ChecklistEntry[] {
  const overrides = loadChecklistOverrides();
  const resolveStatus = (schedule: CareSchedule): CareSchedule["status"] => {
    const saved = overrides[schedule.id];
    if (!saved) return schedule.status;
    // Khôi phục đúng trạng thái quá giờ nếu trước đó từng lưu nhầm PENDING cho mục OVERDUE
    if (saved === "PENDING" && schedule.status === "OVERDUE") return "OVERDUE";
    return saved;
  };
  return [
    ...(DEMO_CARE_SCHEDULES["demo-flock-a"] ?? []).map((schedule) => ({
      schedule: { ...schedule, status: resolveStatus(schedule) },
      houseCode: "CHUỒNG A",
    })),
    ...(DEMO_CARE_SCHEDULES["demo-flock-b"] ?? []).map((schedule) => ({
      schedule: { ...schedule, status: resolveStatus(schedule) },
      houseCode: "CHUỒNG B",
    })),
  ].slice(0, 4);
}

function CareChecklistCard({ houses, isDemo }: { houses: HouseStatus[]; isDemo: boolean }) {
  const [demoItems, setDemoItems] = useState<ChecklistEntry[]>(buildInitialDemoChecklist);
  const [liveItems, setLiveItems] = useState<ChecklistEntry[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Cửa sổ hoàn tác 5 giây cho chế độ Live (cho phép back lại khi bấm nhầm trước khi ghi cứng DB)
  const [undoableLiveIds, setUndoableLiveIds] = useState<Record<string, CareSchedule["status"]>>(
    {},
  );
  const liveTimersRef = useRef<Map<string, number>>(new Map());
  const pendingLiveIdsRef = useRef<Set<string>>(new Set());

  const commitLiveComplete = async (scheduleId: string) => {
    liveTimersRef.current.delete(scheduleId);
    pendingLiveIdsRef.current.delete(scheduleId);
    setUndoableLiveIds((prev) => {
      if (!(scheduleId in prev)) return prev;
      const next = { ...prev };
      delete next[scheduleId];
      return next;
    });
    setBusyId(scheduleId);
    try {
      await completeCareSchedule(scheduleId, {
        completedAt: new Date().toISOString(),
        result: "SUCCESS",
        note: "Đánh dấu hoàn tất nhanh từ Bảng điều khiển.",
      });
    } catch {
      // Nếu backend từ chối thao tác thì khôi phục trạng thái chưa hoàn tất
      setLiveItems((prev) =>
        prev.map((item) =>
          item.schedule.id === scheduleId
            ? { ...item, schedule: { ...item.schedule, status: "PENDING" } }
            : item,
        ),
      );
    } finally {
      setBusyId((curr) => (curr === scheduleId ? null : curr));
    }
  };

  // Khi người dùng rời Dashboard trong khi vẫn còn mục đang đếm ngược hoàn tác, lưu ngay lên Backend
  useEffect(() => {
    const timers = liveTimersRef.current;
    const pending = pendingLiveIdsRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
      pending.forEach((scheduleId) => {
        void completeCareSchedule(scheduleId, {
          completedAt: new Date().toISOString(),
          result: "SUCCESS",
          note: "Đánh dấu hoàn tất nhanh từ Bảng điều khiển.",
        }).catch(() => undefined);
      });
      pending.clear();
    };
  }, []);

  useEffect(() => {
    if (isDemo) return;
    const activeFlocks = houses.filter((h) => h.flock !== null);
    if (activeFlocks.length === 0) return;
    let cancelled = false;
    Promise.all(
      activeFlocks.slice(0, 4).map((house) =>
        fetchCareSchedules(house.flock!.id)
          .then((list) => list.map((schedule) => ({ schedule, houseCode: house.code })))
          .catch(() => [] as ChecklistEntry[]),
      ),
    )
      .then((nested) => {
        if (!cancelled) {
          setLiveItems(nested.flat().slice(0, 6));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isDemo, houses]);

  const items = isDemo ? demoItems : liveItems;
  const completedCount = items.filter((entry) => entry.schedule.status === "COMPLETED").length;
  const totalCount = items.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const allDone = totalCount > 0 && completedCount === totalCount;

  const setDemoStatus = (scheduleId: string, nextStatus: CareSchedule["status"]) => {
    setDemoItems((prev) =>
      prev.map((item) =>
        item.schedule.id === scheduleId
          ? { ...item, schedule: { ...item.schedule, status: nextStatus } }
          : item,
      ),
    );
    const overrides = loadChecklistOverrides();
    if (DEMO_SCHEDULE_BASE_STATUS[scheduleId] === nextStatus) {
      delete overrides[scheduleId];
    } else {
      overrides[scheduleId] = nextStatus;
    }
    saveChecklistOverrides(overrides);
  };

  const handleCompleteItem = (entry: ChecklistEntry) => {
    const isCompleted = entry.schedule.status === "COMPLETED";
    if (isDemo) {
      setDemoStatus(
        entry.schedule.id,
        isCompleted ? uncompletedDemoStatus(entry.schedule.id) : "COMPLETED",
      );
      return;
    }
    if (isCompleted) return;
    const prevStatus = entry.schedule.status;
    setLiveItems((prev) =>
      prev.map((item) =>
        item.schedule.id === entry.schedule.id
          ? { ...item, schedule: { ...item.schedule, status: "COMPLETED" } }
          : item,
      ),
    );
    setUndoableLiveIds((prev) => ({ ...prev, [entry.schedule.id]: prevStatus }));
    pendingLiveIdsRef.current.add(entry.schedule.id);
    const timer = window.setTimeout(() => {
      void commitLiveComplete(entry.schedule.id);
    }, 5000);
    liveTimersRef.current.set(entry.schedule.id, timer);
  };

  const handleUndoItem = (entry: ChecklistEntry) => {
    if (isDemo) {
      setDemoStatus(entry.schedule.id, uncompletedDemoStatus(entry.schedule.id));
      return;
    }
    const timer = liveTimersRef.current.get(entry.schedule.id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      liveTimersRef.current.delete(entry.schedule.id);
    }
    pendingLiveIdsRef.current.delete(entry.schedule.id);
    const prevStatus = undoableLiveIds[entry.schedule.id] ?? "PENDING";
    setUndoableLiveIds((prev) => {
      const next = { ...prev };
      delete next[entry.schedule.id];
      return next;
    });
    setLiveItems((prev) =>
      prev.map((item) =>
        item.schedule.id === entry.schedule.id
          ? { ...item, schedule: { ...item.schedule, status: prevStatus } }
          : item,
      ),
    );
  };

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="glass-medallion h-9 w-9 shrink-0 text-primary-text">
            <ClipboardCheck className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <CardTitle className="font-bold">Checklist chăm sóc & tiêm phòng hôm nay</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Theo dõi đầu việc hằng ngày — tự lưu trạng thái đã làm và hỗ trợ hoàn tác nếu bấm nhầm
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular",
              allDone ? "bg-normal/15 text-normal" : "bg-primary/14 text-primary-text",
            )}
          >
            {allDone ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : null}
            <span>
              <SmoothNumber value={completedCount} reactiveDuration={420} />/{totalCount} mục
            </span>
          </span>
          <a
            href="#/care"
            className="shrink-0 whitespace-nowrap text-xs font-semibold text-primary-text hover:underline"
          >
            Mở Chăm sóc →
          </a>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <AnimatedProgressBar
          percent={progressPct}
          barClassName={allDone ? "bg-normal" : "gradient-primary"}
          trackClassName="h-1.5 w-full"
          durationMs={760}
          reactiveDurationMs={460}
          sheen={allDone}
        />

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-secondary/30 px-4 py-6 text-center text-xs text-muted-foreground">
            Chưa có lịch chăm sóc nào được tạo cho các lứa nuôi hiện tại.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {items.map((entry) => {
              const done = entry.schedule.status === "COMPLETED";
              const overdue = entry.schedule.status === "OVERDUE";
              const busy = busyId === entry.schedule.id;
              const canUndo = done && (isDemo || entry.schedule.id in undoableLiveIds);
              return (
                <div
                  key={entry.schedule.id}
                  className={cn(
                    "glass-inset flex items-center gap-2 rounded-xl px-3.5 py-2.5 transition-[background-color,border-color] duration-150 hover:border-primary/40 hover:bg-secondary/45",
                    done && "border-normal/30 bg-normal/6",
                    overdue && "border-critical/40 bg-critical/8",
                  )}
                >
                  <button
                    type="button"
                    disabled={busy || (!isDemo && done)}
                    onClick={() => handleCompleteItem(entry)}
                    className="group flex min-w-0 flex-1 touch-manipulation items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors duration-200",
                        done
                          ? "border-normal bg-normal text-white"
                          : overdue
                            ? "border-critical/70 text-transparent group-hover:border-primary"
                            : "border-border text-transparent group-hover:border-primary",
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "text-xs font-semibold transition-colors",
                            done ? "text-muted-foreground line-through" : "text-foreground",
                          )}
                        >
                          {entry.schedule.title}
                        </span>
                        <Badge
                          variant={done ? "normal" : overdue ? "critical" : "secondary"}
                          className="px-1.5 py-0 text-[11px]"
                        >
                          {done
                            ? "Hoàn tất"
                            : overdue
                              ? "Quá giờ"
                              : CARE_TYPE_LABELS[entry.schedule.type]}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {entry.houseCode}
                        {entry.schedule.description ? ` · ${entry.schedule.description}` : ""}
                      </p>
                    </div>
                  </button>

                  {canUndo ? (
                    <button
                      type="button"
                      onClick={() => handleUndoItem(entry)}
                      title="Hoàn tác trạng thái hoàn thành"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border/80 bg-card/80 px-2 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-primary/45 hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden />
                      Hoàn tác
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AiRecommendationCard({ model, isDemo }: { model: DashboardModel; isDemo: boolean }) {
  const [demoStore, setDemoStore] = useState<Record<string, ControlDecision[]>>(() =>
    getDemoRecommendations(),
  );
  const [liveItems, setLiveItems] = useState<Array<{ houseCode: string; rec: ControlDecision }>>(
    [],
  );

  useEffect(() => {
    if (!isDemo) return;
    const onChanged = () => setDemoStore(getDemoRecommendations());
    window.addEventListener(RECOMMENDATIONS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(RECOMMENDATIONS_CHANGED_EVENT, onChanged);
  }, [isDemo]);

  useEffect(() => {
    if (isDemo || model.houses.length === 0) return;
    let cancelled = false;
    Promise.all(
      model.houses.slice(0, 4).map((house) =>
        fetchHouseRecommendations(house.id, 3)
          .then((list) => list.map((rec) => ({ houseCode: house.code, rec })))
          .catch(() => [] as Array<{ houseCode: string; rec: ControlDecision }>),
      ),
    )
      .then((nested) => {
        if (!cancelled) {
          setLiveItems(nested.flat().slice(0, 2));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isDemo, model.houses]);

  const recs: Array<{ houseCode: string; rec: ControlDecision }> = isDemo
    ? [
        ...(demoStore["h-a"] ?? []).map((rec) => ({ houseCode: "CHUỒNG A", rec })),
        ...(demoStore["h-b"] ?? []).map((rec) => ({ houseCode: "CHUỒNG B", rec })),
      ].slice(0, 2)
    : liveItems;

  const hasPending = recs.some(
    ({ rec }) => recommendationStatus(rec.decision) === "PENDING_APPROVAL",
  );

  return (
    <Card className="glass-spotlight flex h-full flex-col p-5">
      <div className="mb-3 flex items-center gap-3">
        <div className="gradient-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-primary-foreground shadow-sm">
          <Sparkles className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-foreground">Đề xuất từ AI</h2>
          <p className="text-xs text-muted-foreground">Phân tích đa nguồn IoT & Vision</p>
        </div>
      </div>

      <div className="flex-1 divide-y divide-border/60">
        {recs.length === 0 ? (
          <div className="py-3 text-xs leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">Chưa có đề xuất điều khiển mới</p>
            <p className="mt-1">
              Mọi đề xuất bật quạt hoặc đèn sưởi đều chờ người vận hành phê duyệt trước khi thực
              thi.
            </p>
          </div>
        ) : (
          recs.map(({ houseCode, rec }) => {
            const st = recommendationStatus(rec.decision);
            const badgeVariant =
              st === "PENDING_APPROVAL"
                ? "attention"
                : st === "ACCEPTED"
                  ? "normal"
                  : st === "REJECTED"
                    ? "secondary"
                    : "outline";
            const badgeLabel =
              st === "PENDING_APPROVAL"
                ? "Chờ duyệt"
                : st === "ACCEPTED"
                  ? "Đã chấp nhận"
                  : st === "REJECTED"
                    ? "Đã từ chối"
                    : "Đã ghi nhận";
            return (
              <div key={rec.id} className="py-3 first:pt-1 text-xs">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground">{houseCode}</span>
                  <Badge variant={badgeVariant}>{badgeLabel}</Badge>
                </div>
                <p className="leading-relaxed text-muted-foreground">
                  {recommendationSummary(rec.decision)}
                </p>
              </div>
            );
          })
        )}

        <div className="pt-3 text-xs text-muted-foreground">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <Camera className="h-3.5 w-3.5 text-primary-text" aria-hidden />
              Camera AI Vision
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">YOLO11s</span>
          </div>
          <p className="mt-1 leading-relaxed">
            {model.aiJobs.length > 0
              ? `${model.aiJobs.length} lượt phân tích đã ghi nhận gần đây.`
              : "Sẵn sàng nhận diện & đếm gà từ ảnh/video."}
          </p>
        </div>
      </div>

      <div className="mt-4 flex gap-2 border-t border-border/60 pt-4">
        <a
          href="#/control"
          className={cn(
            "flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            hasPending
              ? "gradient-primary text-primary-foreground shadow-sm hover:brightness-105"
              : "border border-border bg-card/80 text-foreground hover:bg-secondary",
          )}
        >
          <Cpu className="h-3.5 w-3.5" aria-hidden />
          {hasPending ? "Duyệt điều khiển" : "Điều khiển"}
        </a>
        <a
          href="#/camera"
          className="flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-border bg-card/80 px-3 text-xs font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Camera className="h-3.5 w-3.5" aria-hidden />
          Camera AI
        </a>
      </div>
    </Card>
  );
}

type EnvMetricFocus = "all" | "temp" | "humidity" | "nh3";

const ENV_THRESHOLDS = {
  temp: 27,
  humidity: 75,
  nh3: 20,
} as const;

const ENV_METRIC_TABS: Array<{ value: EnvMetricFocus; label: string }> = [
  { value: "all", label: "Tổng hợp" },
  { value: "temp", label: "Nhiệt độ" },
  { value: "humidity", label: "Độ ẩm" },
  { value: "nh3", label: "Khí NH₃" },
];

function TempChartCard({
  model,
  selectedHouseId,
  onSelectHouse,
}: {
  model: DashboardModel;
  selectedHouseId: string | null;
  onSelectHouse: (houseId: string) => void;
}) {
  const withData = model.seriesSets.filter((set) => set.sampleCount > 0);
  const [hours, setHours] = useState(0);
  const [metricFocus, setMetricFocus] = useState<EnvMetricFocus>("all");
  const [chartRef, chartInView] = useInViewOnce<HTMLDivElement>(0.15);
  const { reduced } = useMotionPreference();

  const selected =
    model.seriesSets.find((set) => set.houseId === selectedHouseId) ??
    withData[0] ??
    model.seriesSets[0] ??
    null;

  const spanHours = selected ? seriesSpanHours(selected.points).spanHours : 0;
  const allHours = Math.max(3, Math.round(spanHours));
  const rangeHours = hours === 0 ? allHours : Math.min(hours, allHours);

  const hasHumidity = Boolean(
    selected?.points.some((point) => point.humidity !== null && Number.isFinite(point.humidity)),
  );
  const hasNh3 = Boolean(
    selected?.points.some(
      (point) => point.nh3 !== null && point.nh3 !== undefined && Number.isFinite(point.nh3),
    ),
  );

  const thresholdLabel =
    metricFocus === "humidity"
      ? `Ngưỡng chú ý ${ENV_THRESHOLDS.humidity}%`
      : metricFocus === "nh3"
        ? `Ngưỡng chú ý ${ENV_THRESHOLDS.nh3} ppm`
        : `Ngưỡng chú ý ${ENV_THRESHOLDS.temp}°C`;

  const toggleLegendMetric = (target: Exclude<EnvMetricFocus, "all">) => {
    setMetricFocus((current) => (current === target ? "all" : target));
  };

  return (
    <Card className="h-full">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-2">
        <div>
          <CardTitle className="font-bold">
            Giám sát môi trường — {selected?.houseCode ?? "Chuồng"}
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {selected ? (
              <SeriesCaption set={selected} focus={metricFocus} />
            ) : (
              "Chưa có nguồn dữ liệu lịch sử"
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {model.seriesSets.length > 0 ? (
            <SlidingTabs
              role="group"
              ariaLabel="Chọn chuồng để xem biểu đồ"
              size="sm"
              value={selected?.houseId ?? ""}
              onChange={onSelectHouse}
              items={model.seriesSets.map((set) => ({
                value: set.houseId,
                label: set.houseCode,
              }))}
            />
          ) : null}
          <SlidingTabs
            role="group"
            ariaLabel="Khoảng thời gian hiển thị"
            size="sm"
            framed
            value={String(hours)}
            onChange={(next) => setHours(Number(next))}
            items={[
              { value: "0", label: "Tất cả" },
              { value: "12", label: "12h", disabled: 12 > spanHours },
              { value: "6", label: "6h", disabled: 6 > spanHours },
            ]}
          />
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <SlidingTabs
            role="group"
            ariaLabel="Chọn chỉ số môi trường hiển thị"
            size="sm"
            framed
            value={metricFocus}
            onChange={setMetricFocus}
            items={ENV_METRIC_TABS.map((item) => ({
              ...item,
              disabled:
                (item.value === "humidity" && !hasHumidity) || (item.value === "nh3" && !hasNh3),
            }))}
          />
          <span className="text-[11px] text-muted-foreground">
            {metricFocus === "all"
              ? "Trục phải: °C · bấm từng chỉ số để xem riêng"
              : `Đang tập trung chỉ số ${
                  metricFocus === "temp"
                    ? "Nhiệt độ (°C)"
                    : metricFocus === "humidity"
                      ? "Độ ẩm (%)"
                      : "Khí NH₃ (ppm)"
                }`}
          </span>
        </div>

        {selected && selected.points.length >= 2 ? (
          <div ref={chartRef}>
            <TempChart
              series={selected.points}
              hours={rangeHours}
              metricFocus={metricFocus}
              onHoursChange={setHours}
              animate={chartInView && !reduced}
            />
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-secondary/30 px-4 py-12 text-center text-sm text-muted-foreground">
            <p className="font-semibold text-foreground">Chưa đủ dữ liệu để vẽ biểu đồ</p>
            <p className="mt-1 text-xs">
              {selected?.houseCode ?? "Chuồng này"} hiện có {selected?.sampleCount ?? 0} điểm trong
              24 giờ (cần tối thiểu 2 điểm).
            </p>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          <button
            type="button"
            onClick={() => toggleLegendMetric("temp")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors hover:bg-secondary/70 hover:text-foreground",
              metricFocus === "temp" && "bg-secondary text-foreground font-semibold",
              metricFocus !== "all" && metricFocus !== "temp" && "opacity-45",
            )}
          >
            <span className="h-0.5 w-4 rounded bg-critical" aria-hidden />
            Nhiệt độ (°C)
          </button>
          {hasHumidity ? (
            <button
              type="button"
              onClick={() => toggleLegendMetric("humidity")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors hover:bg-secondary/70 hover:text-foreground",
                metricFocus === "humidity" && "bg-secondary text-foreground font-semibold",
                metricFocus !== "all" && metricFocus !== "humidity" && "opacity-45",
              )}
            >
              <span className="h-0.5 w-4 rounded bg-cold" aria-hidden />
              Độ ẩm (%)
            </button>
          ) : null}
          {hasNh3 ? (
            <button
              type="button"
              onClick={() => toggleLegendMetric("nh3")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors hover:bg-secondary/70 hover:text-foreground",
                metricFocus === "nh3" && "bg-secondary text-foreground font-semibold",
                metricFocus !== "all" && metricFocus !== "nh3" && "opacity-45",
              )}
            >
              <span className="h-0.5 w-4 rounded bg-normal" aria-hidden />
              Khí NH₃ (ppm)
            </button>
          ) : null}
          <span className="inline-flex items-center gap-1.5 px-1">
            <span className="h-0 w-4 border-t border-dashed border-attention" aria-hidden />
            {thresholdLabel}
          </span>
          <span className="ml-auto hidden sm:inline">Rê chuột xem chi tiết điểm đo</span>
        </div>
      </CardContent>
    </Card>
  );
}

function SeriesCaption({ set, focus }: { set: SeriesSet; focus: EnvMetricFocus }) {
  if (focus === "humidity") {
    const values = set.points
      .map((point) => point.humidity)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    if (values.length === 0) return <>Chưa có dữ liệu độ ẩm ({set.sampleCount} điểm)</>;
    return (
      <>
        Đỉnh {Math.round(Math.max(...values))}% / Đáy {Math.round(Math.min(...values))}% ·{" "}
        {set.sampleCount} điểm đo
      </>
    );
  }
  if (focus === "nh3") {
    const values = set.points
      .map((point) => point.nh3)
      .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
    if (values.length === 0) return <>Chưa có dữ liệu khí NH₃ ({set.sampleCount} điểm)</>;
    return (
      <>
        Đỉnh {Math.round(Math.max(...values))} ppm / Đáy {Math.round(Math.min(...values))} ppm ·{" "}
        {set.sampleCount} điểm đo
      </>
    );
  }
  const temps = set.points.map((point) => point.temp).filter((v) => Number.isFinite(v));
  if (temps.length === 0) {
    return <>Chưa có dữ liệu nhiệt độ ({set.sampleCount} điểm)</>;
  }
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  return (
    <>
      Đỉnh {formatVn(max)}°C / Đáy {formatVn(min)}°C · {set.sampleCount} điểm đo
    </>
  );
}

function TempChart({
  series,
  hours,
  metricFocus,
  onHoursChange,
  animate,
}: {
  series: ChartPoint[];
  hours: number;
  metricFocus: EnvMetricFocus;
  onHoursChange: (hours: number) => void;
  animate: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(580);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const tempGradId = useId();
  const humGradId = useId();
  const nh3GradId = useId();
  const { points, stepHours, spanHours } = takeWindow(series, hours);

  useLayoutEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    const measured = Math.round(node.clientWidth);
    if (measured > 0) setWidth(measured);
  }, []);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width ?? 0;
      if (next > 0) setWidth(Math.round(next));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;

    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      const factor = event.deltaY > 0 ? -1 : 1;
      const step = Math.max(1, Math.round(stepHours || 1));
      const next = Math.min(Math.round(spanHours), Math.max(3, hours + factor * step));
      if (next !== hours) onHoursChange(next);
    };

    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [hours, spanHours, stepHours, onHoursChange]);

  const height = width < 520 ? 220 : 250;
  const padLeft = 24;
  const padRight = metricFocus === "nh3" ? 56 : 46;
  const padTop = 20;
  const padBottom = 28;
  const baseline = height - padBottom;
  const plotWidth = Math.max(60, width - padLeft - padRight);
  const plotHeight = baseline - padTop;

  const x = (index: number) => padLeft + (index / Math.max(1, points.length - 1)) * plotWidth;

  // Thang trục Y theo chế độ chỉ số đang chọn
  const temps = points.map((point) => point.temp);
  const tempRawMin = Math.min(...temps, ENV_THRESHOLDS.temp);
  const tempRawMax = Math.max(...temps, ENV_THRESHOLDS.temp);
  const tempMin = Math.floor(tempRawMin - 1);
  const tempMax = Math.ceil(tempRawMax + 1);
  const tempSpan = Math.max(1, tempMax - tempMin);
  const yTemp = (val: number) => padTop + ((tempMax - val) / tempSpan) * plotHeight;

  const humValues = points
    .map((point) => point.humidity)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const humMin =
    metricFocus === "humidity" && humValues.length > 0
      ? Math.max(0, Math.floor(Math.min(...humValues, ENV_THRESHOLDS.humidity) - 5))
      : 35;
  const humMax =
    metricFocus === "humidity" && humValues.length > 0
      ? Math.min(100, Math.ceil(Math.max(...humValues, ENV_THRESHOLDS.humidity) + 5))
      : 95;
  const humSpan = Math.max(10, humMax - humMin);
  const yHum = (val: number) =>
    padTop + ((humMax - Math.min(humMax, Math.max(humMin, val))) / humSpan) * plotHeight;

  const nh3Values = points
    .map((point) => point.nh3)
    .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
  const nh3Min = 0;
  const nh3Max =
    metricFocus === "nh3" && nh3Values.length > 0
      ? Math.max(25, Math.ceil(Math.max(...nh3Values, ENV_THRESHOLDS.nh3) + 4))
      : Math.max(28, nh3Values.length > 0 ? Math.ceil(Math.max(...nh3Values) + 6) : 28);
  const nh3Span = Math.max(10, nh3Max - nh3Min);
  const yNh3 = (val: number) =>
    padTop + ((nh3Max - Math.min(nh3Max, Math.max(nh3Min, val))) / nh3Span) * plotHeight;

  const tempCoords = points.map((point, index) => ({ x: x(index), y: yTemp(point.temp) }));
  const humCoordsByIdx = points.map((point, index) =>
    point.humidity !== null && Number.isFinite(point.humidity)
      ? { x: x(index), y: yHum(point.humidity) }
      : null,
  );
  const nh3CoordsByIdx = points.map((point, index) =>
    point.nh3 !== null && point.nh3 !== undefined && Number.isFinite(point.nh3)
      ? { x: x(index), y: yNh3(point.nh3) }
      : null,
  );

  const humCoords = humCoordsByIdx.filter((c): c is { x: number; y: number } => c !== null);
  const nh3Coords = nh3CoordsByIdx.filter((c): c is { x: number; y: number } => c !== null);

  const showTemp = metricFocus === "all" || metricFocus === "temp";
  const showHum = (metricFocus === "all" || metricFocus === "humidity") && humCoords.length >= 2;
  const showNh3 = (metricFocus === "all" || metricFocus === "nh3") && nh3Coords.length >= 2;

  const tempPath = showTemp ? buildSmoothPath(tempCoords) : "";
  const humPath = showHum ? buildSmoothPath(humCoords) : "";
  const nh3Path = showNh3 ? buildSmoothPath(nh3Coords) : "";

  const tempLast = tempCoords[tempCoords.length - 1] ?? { x: padLeft, y: baseline };
  const humLast = humCoords[humCoords.length - 1] ?? { x: padLeft, y: baseline };
  const nh3Last = nh3Coords[nh3Coords.length - 1] ?? { x: padLeft, y: baseline };

  const tempAreaPath =
    showTemp && tempCoords.length >= 2
      ? `${tempPath} L ${tempLast.x} ${baseline} L ${tempCoords[0]!.x} ${baseline} Z`
      : "";
  const humAreaPath =
    metricFocus === "humidity" && humCoords.length >= 2
      ? `${humPath} L ${humLast.x} ${baseline} L ${humCoords[0]!.x} ${baseline} Z`
      : "";
  const nh3AreaPath =
    metricFocus === "nh3" && nh3Coords.length >= 2
      ? `${nh3Path} L ${nh3Last.x} ${baseline} L ${nh3Coords[0]!.x} ${baseline} Z`
      : "";

  const {
    pathRef: tempPathRef,
    dotRef: tempDotRef,
    areaRef: tempAreaRef,
  } = usePathDraw({
    pathD: tempPath,
    endPoint: tempLast,
    animate: animate && showTemp,
    duration: 850,
    delay: 60,
  });
  const {
    pathRef: humPathRef,
    dotRef: humDotRef,
    areaRef: humAreaRef,
  } = usePathDraw({
    pathD: humPath,
    endPoint: humLast,
    animate: animate && showHum,
    duration: 850,
    delay: metricFocus === "all" ? 150 : 60,
  });
  const {
    pathRef: nh3PathRef,
    dotRef: nh3DotRef,
    areaRef: nh3AreaRef,
  } = usePathDraw({
    pathD: nh3Path,
    endPoint: nh3Last,
    animate: animate && showNh3,
    duration: 850,
    delay: metricFocus === "all" ? 230 : 60,
  });

  // Lưới ngang & mốc trục Y ứng với chỉ số chính đang xem
  const axisConfig =
    metricFocus === "humidity"
      ? {
          values: [humMin, ENV_THRESHOLDS.humidity, humMax],
          threshold: ENV_THRESHOLDS.humidity,
          yOf: yHum,
          fmt: (v: number) => `${v}%`,
        }
      : metricFocus === "nh3"
        ? {
            values: [nh3Min, ENV_THRESHOLDS.nh3, nh3Max],
            threshold: ENV_THRESHOLDS.nh3,
            yOf: yNh3,
            fmt: (v: number) => `${v} ppm`,
          }
        : {
            values: [tempMin, ENV_THRESHOLDS.temp, tempMax],
            threshold: ENV_THRESHOLDS.temp,
            yOf: yTemp,
            fmt: (v: number) => `${v}°`,
          };

  const gridValues = axisConfig.values.filter(
    (value, index, list) => list.indexOf(value) === index,
  );
  const lastX = x(points.length - 1);
  const labelIndices = pickLabelIndices(points.length, x, {
    minGap: 78,
    endPadding: 62,
    endX: lastX,
  });
  const verticalGridXs = [...labelIndices.map((idx) => x(idx)), lastX];

  const handleMouseMove = (event: ReactMouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = event.clientX - rect.left - padLeft;
    const ratio = Math.min(1, Math.max(0, relX / plotWidth));
    setHoverIdx(Math.round(ratio * (points.length - 1)));
  };

  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < points.length ? hoverIdx : null;
  const activePoint = activeIdx !== null ? points[activeIdx]! : null;
  const activeTempCoord = activeIdx !== null && showTemp ? tempCoords[activeIdx]! : null;
  const activeHumCoord = activeIdx !== null && showHum ? humCoordsByIdx[activeIdx]! : null;
  const activeNh3Coord = activeIdx !== null && showNh3 ? nh3CoordsByIdx[activeIdx]! : null;

  const primaryHoverCoord =
    metricFocus === "humidity"
      ? activeHumCoord
      : metricFocus === "nh3"
        ? activeNh3Coord
        : (activeTempCoord ?? activeHumCoord ?? activeNh3Coord);
  const guideStroke =
    metricFocus === "humidity" ? "#3b82f6" : metricFocus === "nh3" ? "#10b981" : "#ef4444";
  const tooltipBelow = primaryHoverCoord !== null && primaryHoverCoord.y < 52;

  return (
    <div ref={wrapRef} className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
        className="block max-w-full cursor-crosshair select-none"
        role="img"
        aria-label={`Biểu đồ giám sát môi trường ${hours} giờ`}
      >
        <defs>
          <linearGradient id={tempGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={humGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={nh3GradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Đường lưới dọc (vertical gridlines) tại các mốc thời gian */}
        {verticalGridXs.map((gx, i) => (
          <line
            key={`vgrid-${i}`}
            x1={gx}
            x2={gx}
            y1={padTop}
            y2={baseline}
            stroke="var(--border)"
            strokeOpacity={0.65}
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        ))}

        {/* Đường lưới ngang & ngưỡng chú ý */}
        {gridValues.map((val) => (
          <g key={val}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={axisConfig.yOf(val)}
              y2={axisConfig.yOf(val)}
              stroke={val === axisConfig.threshold ? "var(--attention)" : "var(--border)"}
              strokeWidth={1}
              strokeDasharray={val === axisConfig.threshold ? "4 4" : "3 3"}
            />
            <text
              x={width - padRight + 8}
              y={axisConfig.yOf(val) + 4}
              fill={val === axisConfig.threshold ? "var(--attention)" : "var(--muted-foreground)"}
              fontSize={11}
            >
              {axisConfig.fmt(val)}
            </text>
          </g>
        ))}

        {/* Đường Khí NH₃ (xanh ngọc) */}
        {showNh3 ? (
          <>
            {nh3AreaPath ? (
              <path ref={nh3AreaRef} d={nh3AreaPath} fill={`url(#${nh3GradId})`} />
            ) : null}
            <path
              ref={nh3PathRef}
              d={nh3Path}
              fill="none"
              stroke="#10b981"
              strokeWidth={metricFocus === "nh3" ? 2.5 : 1.9}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={metricFocus === "nh3" ? 1 : 0.84}
            />
          </>
        ) : null}

        {/* Đường Độ ẩm (xanh dương) */}
        {showHum ? (
          <>
            {humAreaPath ? (
              <path ref={humAreaRef} d={humAreaPath} fill={`url(#${humGradId})`} />
            ) : null}
            <path
              ref={humPathRef}
              d={humPath}
              fill="none"
              stroke="#3b82f6"
              strokeWidth={metricFocus === "humidity" ? 2.5 : 1.9}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={metricFocus === "humidity" ? 1 : 0.84}
            />
          </>
        ) : null}

        {/* Đường Nhiệt độ (đỏ) */}
        {showTemp ? (
          <>
            {tempAreaPath ? (
              <path ref={tempAreaRef} d={tempAreaPath} fill={`url(#${tempGradId})`} />
            ) : null}
            <path
              ref={tempPathRef}
              d={tempPath}
              fill="none"
              stroke="#ef4444"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : null}

        {/* Chấm đầu nét vẽ & chấm tĩnh ở mốc cuối — luôn giữ mounted (ẩn bằng opacity khi hover) để đổi chuồng không bao giờ mất chấm */}
        <g
          style={{
            opacity: activeIdx !== null ? 0 : 1,
            transition: "opacity 120ms ease",
          }}
        >
          {showNh3 ? (
            <g
              ref={nh3DotRef}
              transform={`translate(${nh3Last.x.toFixed(2)} ${nh3Last.y.toFixed(2)})`}
            >
              <circle cx={0} cy={0} r={5.5} fill="#10b981" opacity={0.22} />
              <circle cx={0} cy={0} r={3.2} fill="#10b981" />
            </g>
          ) : null}
          {showHum ? (
            <g
              ref={humDotRef}
              transform={`translate(${humLast.x.toFixed(2)} ${humLast.y.toFixed(2)})`}
            >
              <circle cx={0} cy={0} r={5.5} fill="#3b82f6" opacity={0.22} />
              <circle cx={0} cy={0} r={3.2} fill="#3b82f6" />
            </g>
          ) : null}
          {showTemp ? (
            <g
              ref={tempDotRef}
              transform={`translate(${tempLast.x.toFixed(2)} ${tempLast.y.toFixed(2)})`}
            >
              <circle cx={0} cy={0} r={6} fill="#ef4444" opacity={0.24} />
              <circle cx={0} cy={0} r={3.5} fill="#ef4444" />
            </g>
          ) : null}
        </g>

        {/* Đường gióng đứng + chấm màu đồng bộ trên tất cả các đường khi rê chuột */}
        {primaryHoverCoord ? (
          <g>
            <line
              x1={primaryHoverCoord.x}
              x2={primaryHoverCoord.x}
              y1={padTop}
              y2={baseline}
              stroke={guideStroke}
              strokeOpacity={0.45}
              strokeDasharray="3 3"
            />
            {activeNh3Coord ? (
              <circle
                cx={activeNh3Coord.x}
                cy={activeNh3Coord.y}
                r={metricFocus === "nh3" ? 5 : 4}
                fill="#10b981"
                stroke="var(--card)"
                strokeWidth={2}
              />
            ) : null}
            {activeHumCoord ? (
              <circle
                cx={activeHumCoord.x}
                cy={activeHumCoord.y}
                r={metricFocus === "humidity" ? 5 : 4}
                fill="#3b82f6"
                stroke="var(--card)"
                strokeWidth={2}
              />
            ) : null}
            {activeTempCoord ? (
              <circle
                cx={activeTempCoord.x}
                cy={activeTempCoord.y}
                r={5}
                fill="#ef4444"
                stroke="var(--card)"
                strokeWidth={2}
              />
            ) : null}
          </g>
        ) : null}

        {labelIndices.map((index) => (
          <text
            key={`label-${points[index]!.time}-${index}`}
            x={x(index)}
            y={height - 8}
            textAnchor="middle"
            fill="var(--muted-foreground)"
            fontSize={11}
          >
            {points[index]!.time}
          </text>
        ))}
        <text
          x={lastX}
          y={height - 8}
          textAnchor="end"
          fill="var(--muted-foreground)"
          fontSize={11}
        >
          {points[points.length - 1]?.time}
        </text>
      </svg>

      {activePoint && primaryHoverCoord ? (
        <div
          style={{
            left: `${Math.min(Math.max(primaryHoverCoord.x, 96), width - 108)}px`,
            top: tooltipBelow
              ? `${Math.min(baseline - 28, primaryHoverCoord.y + 14)}px`
              : `${Math.max(4, primaryHoverCoord.y - 38)}px`,
          }}
          className="glass-popover pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold text-foreground tabular"
        >
          <span>{activePoint.time}</span>
          {showTemp ? (
            <span className="text-critical"> · {formatVn(activePoint.temp)}°C</span>
          ) : null}
          {showHum && activePoint.humidity !== null ? (
            <span className="text-cold"> · {Math.round(activePoint.humidity)}%</span>
          ) : null}
          {showNh3 && activePoint.nh3 !== null && activePoint.nh3 !== undefined ? (
            <span className="text-normal"> · {Math.round(activePoint.nh3)} ppm</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-14 w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}

function DashboardError({
  message,
  onRetry,
  onDemo,
}: {
  message: string | null;
  onRetry: () => void;
  onDemo: () => void;
}) {
  return (
    <div className="glass-surface mx-auto max-w-md rounded-2xl border p-8 text-center">
      <div className="text-3xl" aria-hidden>
        ⚠️
      </div>
      <h2 className="mt-3 text-base font-bold text-foreground">Không tải được bảng điều khiển</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {message ?? "Không kết nối được backend."} Hãy kiểm tra backend đang chạy rồi thử lại.
      </p>
      <div className="mt-4 flex justify-center gap-2">
        <Button onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden />
          Thử lại
        </Button>
        <Button variant="outline" onClick={onDemo}>
          Xem dữ liệu mẫu
        </Button>
      </div>
    </div>
  );
}

function DashboardEmpty({
  onDemo,
  isStaffOnly,
}: {
  onDemo: () => void;
  isStaffOnly: boolean;
}) {
  return (
    <div className="glass-surface mx-auto max-w-md rounded-2xl border p-8 text-center">
      <div className="text-3xl" aria-hidden>
        🏠
      </div>
      <h2 className="mt-3 text-base font-bold text-foreground">
        {isStaffOnly ? "Chưa được phân công chuồng" : "Chưa có dữ liệu trang trại"}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {isStaffOnly
          ? "Tài khoản STAFF của bạn hiện chưa được gán chuồng nào. Vui lòng liên hệ Quản trị viên hoặc Quản lý trang trại để được phân công."
          : "Trại chưa có trang trại hoặc chuồng trại nào. Hãy tạo trang trại đầu tiên để bắt đầu."}
      </p>
      <div className="mt-4 flex justify-center gap-2">
        {!isStaffOnly ? (
          <a href="#/farms">
            <Button>
              Đến Trang trại
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
          </a>
        ) : null}
        <Button variant="outline" onClick={onDemo}>
          Xem dữ liệu mẫu
        </Button>
      </div>
    </div>
  );
}
