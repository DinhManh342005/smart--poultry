import { useEffect, useId, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import {
  AlertTriangle,
  Bird,
  Camera,
  ChevronRight,
  Clock,
  Cpu,
  Download,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Warehouse,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  DEMO_RECOMMENDATIONS,
  fetchHouseRecommendations,
  recommendationStatus,
  recommendationSummary,
} from "../api/control";
import type { ControlDecision } from "../api/types";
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

const LEVEL_VARIANT: Record<TempLevel, "normal" | "attention" | "critical" | "cold"> = {
  normal: "normal",
  attention: "attention",
  critical: "critical",
  cold: "cold",
};

const STAGE_LABELS: Record<"BROODING" | "GROWING" | "FINISHING", string> = {
  BROODING: "Úm",
  GROWING: "Sinh trưởng",
  FINISHING: "Vỗ béo",
};

export function DashboardPage() {
  const { isStaffOnly } = useAuth();
  const { status, model, error, source, refreshing, loadLive, loadDemo, refresh } = useDashboard();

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

  return (
    <div className="space-y-6 motion-safe-fade">
      {source === "demo" ? <DemoBanner /> : null}

      {/* Header row — matching demoUI.html */}
      <DashboardHeader model={model} refreshing={refreshing} onRefresh={refresh} />

      {/* Row 1: 4 Vibrant Gradient Stat Cards */}
      <GradientStatGrid model={model} />

      {/* Row 2: Environment Chart (2/3) + AI Risk Gauge (1/3) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TempChartCard model={model} />
        </div>
        <RiskGaugeCard model={model} />
      </div>

      {/* Row 3: Farm Map 2x2 (1/3) + Recent Alerts (2/3) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <FarmMapCard houses={model.houses} />
        <div className="lg:col-span-2">
          <RecentAlertsCard alerts={model.alerts} houses={model.houses} />
        </div>
      </div>

      {/* Row 4: Flock Progress (2/3) + AI Recommendations (1/3) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <FlockLifecycleOverviewCard houses={model.houses} />
        </div>
        <AiRecommendationCard model={model} isDemo={source === "demo"} />
      </div>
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
}: {
  model: DashboardModel;
  refreshing: boolean;
  onRefresh: () => void;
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
      <div className="flex items-center gap-2">
        <a
          href="#/reports"
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-secondary"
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

function GradientStatGrid({ model }: { model: DashboardModel }) {
  const cards: Array<{
    href: string;
    label: string;
    value: string | number;
    sub: string;
    gradient: string;
    icon: LucideIcon;
  }> = [
    {
      href: "#/farms",
      label: "Khu vực chuồng",
      value: model.counts.totalHouses,
      sub: `${model.houses.filter((h) => h.dataState !== "no-data").length} đang gửi dữ liệu`,
      gradient: "gradient-primary",
      icon: Warehouse,
    },
    {
      href: "#/flocks",
      label: "Lứa nuôi hoạt động",
      value: model.counts.activeFlocks,
      sub: `Tổng ${model.flockSummary.birds.toLocaleString("vi-VN")} con đang nuôi`,
      gradient: "gradient-blue",
      icon: Bird,
    },
    {
      href: "#/alerts",
      label: "Cảnh báo đang mở",
      value: model.counts.openAlerts,
      sub: model.counts.openAlerts > 0 ? "Cần kiểm tra & tiếp nhận" : "Tất cả trong ngưỡng an toàn",
      gradient: "gradient-orange",
      icon: AlertTriangle,
    },
    {
      href: "#/iot",
      label: "Thiết bị trực tuyến",
      value: model.counts.onlineDevices,
      sub: "Cảm biến & thiết bị chấp hành",
      gradient: "gradient-purple",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((item) => {
        const Icon = item.icon;
        return (
          <a
            key={item.href}
            href={item.href}
            className={cn(
              item.gradient,
              "relative block overflow-hidden rounded-2xl border border-white/25 p-5 text-white backdrop-blur-md transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
          >
            <div className="pointer-events-none absolute -right-4 -top-4 opacity-20">
              <Icon className="h-24 w-24" aria-hidden />
            </div>
            <div className="relative">
              <div className="mb-2 flex items-center gap-2 text-sm text-white/85">
                <Icon className="h-4 w-4" aria-hidden />
                <span>{item.label}</span>
              </div>
              <div className="mb-1 font-mono text-3xl font-bold tabular">{item.value}</div>
              <div className="text-xs text-white/80">{item.sub}</div>
            </div>
          </a>
        );
      })}
    </div>
  );
}

function RiskGaugeCard({ model }: { model: DashboardModel }) {
  const [gaugeRef, gaugeInView] = useInViewOnce<HTMLDivElement>(0.35);
  const { score, label } = model.risk;
  const strokeColor = score >= 70 ? "#ef4444" : score >= 40 ? "#f59e0b" : "#10b981";
  const toneClass = score >= 70 ? "text-critical" : score >= 40 ? "text-attention" : "text-normal";
  const badgeVariant = score >= 70 ? "critical" : score >= 40 ? "attention" : "normal";

  const clamped = Math.min(100, Math.max(0, score));
  const cx = 80;
  const cy = 76;
  const r = 60;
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
    model.houses.find((h) => h.temp !== null) ?? model.houses[0] ?? null;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="font-bold">Đánh giá rủi ro AI</CardTitle>
        <p className="text-xs text-muted-foreground">Tổng hợp từ IoT + Camera + Dữ liệu đàn</p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-3">
        <div ref={gaugeRef} className="flex flex-col items-center justify-center py-2">
          <div className="relative h-[96px] w-[160px]">
            <svg
              viewBox="0 0 160 96"
              className="block h-full w-full overflow-visible"
              role="img"
              aria-label={`Chỉ số rủi ro ${clamped} trên 100`}
            >
              <path
                d={trackPath}
                fill="none"
                stroke="var(--border)"
                strokeWidth={11}
                strokeLinecap="round"
              />
              {clamped > 0 ? (
                <>
                  <path
                    ref={pathRef}
                    d={activePath}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={11}
                    strokeLinecap="round"
                  />
                  <g ref={dotRef} transform={`translate(${endX.toFixed(2)} ${endY.toFixed(2)})`}>
                    <circle cx={0} cy={0} r={6} fill={strokeColor} opacity={0.25} />
                    <circle cx={0} cy={0} r={3.5} fill={strokeColor} />
                  </g>
                </>
              ) : null}
            </svg>
            <div className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-col items-center leading-none">
              <span className={cn("font-mono text-4xl font-bold tabular", toneClass)}>
                <CountUpValue value={clamped} />
              </span>
              <span className="mt-1 text-xs font-medium text-muted-foreground">/ 100</span>
            </div>
          </div>

          <div className="mt-3">
            <Badge variant={badgeVariant} className="px-3 py-1 text-xs font-bold">
              {label}
            </Badge>
          </div>
        </div>

        <div className="space-y-1.5 border-t border-border pt-3 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Nhiệt độ ({primaryHouse?.code ?? "—"}):</span>
            <span
              className={cn(
                "font-mono font-semibold tabular",
                primaryHouse?.level === "critical"
                  ? "text-critical"
                  : primaryHouse?.level === "attention"
                    ? "text-attention"
                    : "text-normal",
              )}
            >
              {primaryHouse?.temp !== null && primaryHouse?.temp !== undefined
                ? `${formatVn(primaryHouse.temp)}°C`
                : "—"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Độ ẩm:</span>
            <span className="font-mono font-semibold text-foreground tabular">
              {primaryHouse?.humidity !== null && primaryHouse?.humidity !== undefined
                ? `${Math.round(primaryHouse.humidity)}%`
                : "—"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Không khí (NH₃):</span>
            <span
              className={cn(
                "font-mono font-semibold tabular",
                primaryHouse?.nh3 !== null &&
                  primaryHouse?.nh3 !== undefined &&
                  primaryHouse.nh3 >= 20
                  ? "text-attention"
                  : "text-normal",
              )}
            >
              {primaryHouse?.nh3 !== null && primaryHouse?.nh3 !== undefined
                ? `${Math.round(primaryHouse.nh3)} ppm`
                : "—"}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function FarmMapCard({ houses }: { houses: HouseStatus[] }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle className="font-bold">Sơ đồ trang trại</CardTitle>
        <a href="#/farms" className="text-xs font-semibold text-primary-text hover:underline">
          Quản lý →
        </a>
      </CardHeader>
      <CardContent className="flex-1">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {houses.map((house) => {
            const level = house.level;
            const cardTone =
              level === "critical"
                ? "border-critical/50 bg-critical/10"
                : level === "attention"
                  ? "border-attention/50 bg-attention/10"
                  : level === "cold"
                    ? "border-cold/40 bg-cold/10"
                    : level === "normal"
                      ? "border-normal/40 bg-normal/10"
                      : "border-border bg-secondary/50";
            return (
              <a
                key={house.id}
                href={`#/houses/${house.id}`}
                className={cn(
                  "block rounded-xl border-2 p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-md",
                  cardTone,
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-bold text-foreground">{house.code}</span>
                  {level === "critical" || level === "attention" ? (
                    <AlertTriangle
                      className={cn(
                        "h-4 w-4 shrink-0",
                        level === "critical" ? "text-critical" : "text-attention",
                      )}
                      aria-hidden
                    />
                  ) : null}
                </div>
                <div className="mb-2.5 truncate text-xs text-muted-foreground">{house.name}</div>

                <div className="grid grid-cols-3 gap-1 text-center">
                  <div>
                    <div className="text-[11px] text-muted-foreground">Nhiệt</div>
                    <div
                      className={cn(
                        "font-mono text-sm font-bold tabular",
                        level === "critical"
                          ? "text-critical"
                          : level === "attention"
                            ? "text-attention"
                            : "text-foreground",
                      )}
                    >
                      {house.temp !== null ? `${formatVn(house.temp)}°` : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Ẩm</div>
                    <div className="font-mono text-sm font-bold text-foreground tabular">
                      {house.humidity !== null ? `${Math.round(house.humidity)}%` : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Khí</div>
                    <div className="font-mono text-sm font-bold text-foreground tabular">
                      {house.nh3 !== null ? Math.round(house.nh3) : "—"}
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-[11px]">
                  <span className="text-muted-foreground tabular">
                    {house.flock
                      ? `${house.flock.currentCount.toLocaleString("vi-VN")} con`
                      : "Trống"}
                  </span>
                  {level ? (
                    <Badge variant={LEVEL_VARIANT[level]} className="px-2 py-0 text-[10px]">
                      {TEMP_LEVEL_LABELS[level]}
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="px-2 py-0 text-[10px]">
                      Chờ dữ liệu
                    </Badge>
                  )}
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
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle className="font-bold">Cảnh báo gần đây</CardTitle>
        <a href="#/alerts" className="text-xs font-semibold text-primary-text hover:underline">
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
          <div className="space-y-2.5">
            {alerts.slice(0, 5).map((alert) => {
              const isCritical = alert.severity === "critical";
              const isAttention = alert.severity === "attention";
              return (
                <a
                  key={alert.id}
                  href="#/alerts"
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3 transition-colors hover:shadow-sm",
                    isCritical
                      ? "border-critical/30 bg-critical/10"
                      : isAttention
                        ? "border-attention/30 bg-attention/10"
                        : "border-border bg-secondary/40",
                  )}
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white",
                      isCritical ? "bg-critical" : isAttention ? "bg-attention" : "bg-cold",
                    )}
                  >
                    <AlertTriangle className="h-5 w-5" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{alert.title}</span>
                      <Badge variant={isCritical ? "critical" : isAttention ? "attention" : "cold"}>
                        {isCritical ? "NGUY HIỂM" : isAttention ? "CẢNH BÁO" : "THÔNG TIN"}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {alert.description}
                    </p>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      {alert.minutesAgo <= 1 ? "Vừa xảy ra" : `${alert.minutesAgo} phút trước`} ·{" "}
                      {alert.houseCode}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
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
      <CardHeader className="flex-row items-center justify-between pb-3">
        <div>
          <CardTitle className="font-bold">Tiến độ lứa nuôi (Chu kỳ 42 ngày)</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Theo dõi ngày tuổi, giai đoạn sinh trưởng và tỷ lệ sống
          </p>
        </div>
        <a href="#/flocks" className="text-xs font-semibold text-primary-text hover:underline">
          Quản lý đàn →
        </a>
      </CardHeader>
      <CardContent className="flex-1">
        {activeFlocks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-secondary/30 p-6 text-center text-sm text-muted-foreground">
            Hiện chưa có đàn gà nào ở trạng thái đang nuôi.
          </div>
        ) : (
          <div ref={listRef} className="space-y-3">
            {activeFlocks.map(({ houseCode, flock }, index) => {
              const pct = Math.min(100, Math.max(4, Math.round((flock.ageInDays / 42) * 100)));
              const survivalNum =
                flock.initialCount > 0 ? (flock.currentCount / flock.initialCount) * 100 : null;
              const delayMs = index * 100;
              return (
                <a
                  key={flock.id}
                  href={`#/flocks/${flock.id}`}
                  className="block rounded-xl border border-border bg-secondary/40 p-3.5 transition-colors hover:border-primary/40 hover:bg-secondary/70"
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-foreground">
                      {houseCode} · <span className="font-mono">{flock.code}</span>
                    </span>
                    <span className="text-xs font-semibold text-primary-text tabular">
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
                        ? "bg-attention"
                        : flock.stage === "GROWING"
                          ? "bg-cold"
                          : "gradient-primary",
                    )}
                  />
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground tabular">
                    <span>
                      {flock.currentCount.toLocaleString("vi-VN")} /{" "}
                      {flock.initialCount.toLocaleString("vi-VN")} con
                    </span>
                    <span className="font-semibold text-normal">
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

function AiRecommendationCard({ model, isDemo }: { model: DashboardModel; isDemo: boolean }) {
  const [liveItems, setLiveItems] = useState<Array<{ houseCode: string; rec: ControlDecision }>>(
    [],
  );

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
        ...(DEMO_RECOMMENDATIONS["h-a"] ?? []).map((rec) => ({ houseCode: "CHUỒNG A", rec })),
        ...(DEMO_RECOMMENDATIONS["h-b"] ?? []).map((rec) => ({ houseCode: "CHUỒNG B", rec })),
      ].slice(0, 2)
    : liveItems;

  return (
    <Card className="glass-spotlight flex h-full flex-col border-2 border-primary/25 p-5">
      <div className="mb-3 flex items-center gap-3">
        <div className="gradient-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm">
          <Sparkles className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <h2 className="text-sm font-bold text-foreground">Đề xuất từ AI</h2>
          <p className="text-xs text-muted-foreground">Phân tích đa nguồn IoT & Vision</p>
        </div>
      </div>

      <div className="flex-1 space-y-2.5">
        {recs.length === 0 ? (
          <div className="rounded-xl border border-primary/20 bg-card/80 p-3.5 text-xs leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">Chưa có đề xuất điều khiển mới</p>
            <p className="mt-1">
              Mọi đề xuất bật quạt / đèn sưởi đều chờ con người phê duyệt trước khi thực thi
              (DEC-015).
            </p>
          </div>
        ) : (
          recs.map(({ houseCode, rec }) => {
            const st = recommendationStatus(rec.decision);
            return (
              <div
                key={rec.id}
                className="rounded-xl border border-primary/20 bg-card/90 p-3 text-xs"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground">{houseCode}</span>
                  <Badge variant={st === "PENDING_APPROVAL" ? "attention" : "normal"}>
                    {st === "PENDING_APPROVAL" ? "Chờ duyệt" : "Đã ghi nhận"}
                  </Badge>
                </div>
                <p className="text-muted-foreground">{recommendationSummary(rec.decision)}</p>
              </div>
            );
          })
        )}

        <div className="rounded-xl border border-border/70 bg-card/70 p-3 text-xs text-muted-foreground">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <Camera className="h-3.5 w-3.5 text-primary-text" aria-hidden />
              Camera AI Vision
            </span>
            <span className="font-mono text-[11px]">YOLO11s</span>
          </div>
          <p className="mt-1">
            {model.aiJobs.length > 0
              ? `${model.aiJobs.length} lượt phân tích đã ghi nhận gần đây.`
              : "Sẵn sàng nhận diện & đếm gà từ ảnh/video."}
          </p>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <a
          href="#/control"
          className="gradient-primary flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95"
        >
          <Cpu className="h-3.5 w-3.5" aria-hidden />
          Điều khiển
        </a>
        <a
          href="#/camera"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-bold text-foreground hover:bg-secondary"
        >
          <Camera className="h-3.5 w-3.5" aria-hidden />
          Camera AI
        </a>
      </div>
    </Card>
  );
}

function TempChartCard({ model }: { model: DashboardModel }) {
  const withData = model.seriesSets.filter((set) => set.sampleCount > 0);
  const [selectedId, setSelectedId] = useState<string | null>(withData[0]?.houseId ?? null);
  const [hours, setHours] = useState(0);
  const [chartRef, chartInView] = useInViewOnce<HTMLDivElement>(0.4);
  const { reduced } = useMotionPreference();

  const selected =
    model.seriesSets.find((set) => set.houseId === selectedId) ??
    withData[0] ??
    model.seriesSets[0] ??
    null;

  const spanHours = selected ? seriesSpanHours(selected.points).spanHours : 0;
  const allHours = Math.max(3, Math.round(spanHours));
  const rangeHours = hours === 0 ? allHours : Math.min(hours, allHours);

  return (
    <Card className="h-full">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="font-bold">
            Giám sát môi trường — {selected?.houseCode ?? "Chuồng"}
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {selected ? <SeriesCaption set={selected} /> : "Chưa có nguồn dữ liệu lịch sử"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {model.seriesSets.length > 0 ? (
            <SlidingTabs
              role="group"
              ariaLabel="Chọn chuồng để xem biểu đồ"
              size="sm"
              value={selected?.houseId ?? ""}
              onChange={setSelectedId}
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
        {selected && selected.points.length >= 2 ? (
          <div ref={chartRef}>
            <TempChart
              key={selected.houseId}
              series={selected.points}
              hours={rangeHours}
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
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-critical" aria-hidden />
            Nhiệt độ (°C)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-cold" aria-hidden />
            Độ ẩm (%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-4 border-t border-dashed border-attention" aria-hidden />
            Ngưỡng chú ý 27°C
          </span>
          <span className="ml-auto hidden sm:inline">Rê chuột xem chi tiết điểm đo</span>
        </div>
      </CardContent>
    </Card>
  );
}

function SeriesCaption({ set }: { set: SeriesSet }) {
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
  onHoursChange,
  animate,
}: {
  series: ChartPoint[];
  hours: number;
  onHoursChange: (hours: number) => void;
  animate: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(580);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const areaGradId = useId();
  const { points, stepHours, spanHours } = takeWindow(series, hours);
  const threshold = 27;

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
  const padRight = 46;
  const padTop = 20;
  const padBottom = 28;
  const baseline = height - padBottom;
  const plotWidth = Math.max(60, width - padLeft - padRight);

  const temps = points.map((point) => point.temp);
  const rawMin = Math.min(...temps, threshold);
  const rawMax = Math.max(...temps, threshold);
  const minTemp = Math.floor(rawMin - 1);
  const maxTemp = Math.ceil(rawMax + 1);
  const span = Math.max(1, maxTemp - minTemp);

  const x = (index: number) => padLeft + (index / Math.max(1, points.length - 1)) * plotWidth;
  const y = (temp: number) => padTop + ((maxTemp - temp) / span) * (baseline - padTop);

  const coords = points.map((point, index) => ({ x: x(index), y: y(point.temp) }));
  const linePath = buildSmoothPath(coords);
  const lastCoord = coords[coords.length - 1]!;
  const areaPath = `${linePath} L ${lastCoord.x} ${baseline} L ${coords[0]!.x} ${baseline} Z`;

  const humidityCoords = points
    .map((point, index) => {
      if (point.humidity === null || !Number.isFinite(point.humidity)) return null;
      const ratio = Math.min(1, Math.max(0, (point.humidity - 30) / 70));
      const py = baseline - ratio * (baseline - padTop) * 0.85;
      return { x: x(index), y: py };
    })
    .filter((item): item is { x: number; y: number } => item !== null);
  const humidityPath = humidityCoords.length >= 2 ? buildSmoothPath(humidityCoords) : null;

  const { pathRef, dotRef, areaRef } = usePathDraw({
    pathD: linePath,
    endPoint: lastCoord,
    animate,
    duration: 850,
    delay: 80,
  });

  const gridValues = [minTemp, threshold, maxTemp].filter(
    (value, index, list) => list.indexOf(value) === index,
  );
  const lastX = x(points.length - 1);
  const labelIndices = pickLabelIndices(points.length, x, {
    minGap: 78,
    endPadding: 62,
    endX: lastX,
  });

  const handleMouseMove = (event: ReactMouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = event.clientX - rect.left - padLeft;
    const ratio = Math.min(1, Math.max(0, relX / plotWidth));
    setHoverIdx(Math.round(ratio * (points.length - 1)));
  };

  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < points.length ? hoverIdx : null;
  const activePoint = activeIdx !== null ? points[activeIdx]! : null;
  const activeCoord = activeIdx !== null ? coords[activeIdx]! : null;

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
        aria-label={`Biểu đồ nhiệt độ ${hours} giờ, từ ${formatVn(rawMin)} đến ${formatVn(rawMax)} độ C`}
      >
        <defs>
          <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
          </linearGradient>
        </defs>

        {gridValues.map((temp) => (
          <g key={temp}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y(temp)}
              y2={y(temp)}
              stroke={temp === threshold ? "var(--attention)" : "var(--border)"}
              strokeWidth={1}
              strokeDasharray={temp === threshold ? "4 4" : "3 3"}
            />
            <text
              x={width - padRight + 8}
              y={y(temp) + 4}
              fill={temp === threshold ? "var(--attention)" : "var(--muted-foreground)"}
              fontSize={11}
            >
              {temp}°
            </text>
          </g>
        ))}

        {humidityPath ? (
          <path
            d={humidityPath}
            fill="none"
            stroke="#3b82f6"
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.75}
          />
        ) : null}

        <path ref={areaRef} d={areaPath} fill={`url(#${areaGradId})`} />
        <path
          ref={pathRef}
          d={linePath}
          fill="none"
          stroke="#ef4444"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {activeCoord ? (
          <g>
            <line
              x1={activeCoord.x}
              x2={activeCoord.x}
              y1={padTop}
              y2={baseline}
              stroke="#ef4444"
              strokeOpacity={0.4}
              strokeDasharray="3 3"
            />
            <circle cx={activeCoord.x} cy={activeCoord.y} r={5} fill="#ef4444" stroke="var(--card)" strokeWidth={2} />
          </g>
        ) : (
          <g
            ref={dotRef}
            transform={`translate(${lastCoord.x.toFixed(2)} ${lastCoord.y.toFixed(2)})`}
          >
            <circle cx={0} cy={0} r={6} fill="#ef4444" opacity={0.22} />
            <circle cx={0} cy={0} r={3.5} fill="#ef4444" />
          </g>
        )}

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

      {activePoint && activeCoord ? (
        <div
          style={{
            left: `${Math.min(Math.max(activeCoord.x, 76), width - 86)}px`,
            top: `${Math.max(4, activeCoord.y - 34)}px`,
          }}
          className="pointer-events-none absolute -translate-x-1/2 rounded-lg border border-border bg-card px-2.5 py-1 font-mono text-xs font-semibold text-foreground shadow-md tabular"
        >
          {activePoint.time} · <span className="text-critical">{formatVn(activePoint.temp)}°C</span>
          {activePoint.humidity !== null ? (
            <span className="text-cold"> · {Math.round(activePoint.humidity)}%</span>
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
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl lg:col-span-2" />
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
