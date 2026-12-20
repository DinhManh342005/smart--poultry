import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  Bird,
  ChevronRight,
  Clock,
  FlaskConical,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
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
import { useReveal } from "../lib/useReveal";
import { useInViewOnce } from "../lib/useInViewOnce";
import { usePathDraw } from "../lib/usePathDraw";
import {
  formatMetricNumber,
  metricDecimals,
  parseMetricNumber,
  useCountUp,
} from "../lib/useCountUp";
import { useMotionPreference } from "../lib/motion";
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
    <div className="cine-page space-y-4 motion-safe-fade">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-foreground">Bảng điều khiển</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Theo dõi nhiệt độ, độ ẩm, NH₃ và tình trạng đàn theo thời gian thực.
        </p>
      </div>
      {source === "demo" ? <DemoBanner /> : null}
      <SummaryBar model={model} refreshing={refreshing} onRefresh={refresh} />
      <AlertStrip alerts={model.alerts} houses={model.houses} />
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr] xl:items-stretch">
        <Reveal className="h-full min-w-0">
          <FarmMap houses={model.houses} />
        </Reveal>
        <div className="flex h-full flex-col gap-4">
          <Reveal>
            <RiskCard model={model} />
          </Reveal>
          <Reveal className="flex flex-1 flex-col">
            <AiJobsCard model={model} />
          </Reveal>
        </div>
      </div>
      <MetricGrid model={model} />
      <Reveal>
        <TempChartCard model={model} />
      </Reveal>
      <div className="grid gap-4 lg:grid-cols-2">
        <Reveal className="h-full">
          <AiRecommendationsCard model={model} isDemo={source === "demo"} />
        </Reveal>
        <Reveal className="h-full">
          <FlockLifecycleOverviewCard houses={model.houses} />
        </Reveal>
      </div>
    </div>
  );
}

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={cn("reveal-block", className)}>
      {children}
    </div>
  );
}

function DemoBanner() {
  return (
    <div className="flex items-center gap-2 rounded-md border border-attention/40 bg-attention/10 px-3 py-2 text-sm text-attention">
      <FlaskConical className="h-4 w-4 shrink-0" aria-hidden />
      Đang xem dữ liệu mẫu — không kết nối backend.
    </div>
  );
}

function SummaryBar({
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
      ? "Chưa có mốc cập nhật"
      : minutes <= 1
        ? "Vừa cập nhật"
        : `${minutes} phút trước`;
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-border bg-card px-4 py-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-bold text-foreground">
            {model.farm?.name ?? "Trang trại"}
          </span>
          {model.farm?.address ? (
            <span className="text-xs text-muted-foreground">· {model.farm.address}</span>
          ) : null}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>{model.counts.totalHouses} chuồng</span>
          <span aria-hidden>·</span>
          <span>{model.counts.activeFlocks} đàn đang nuôi</span>
          <span aria-hidden>·</span>
          <span>{model.counts.onlineDevices} thiết bị trực tuyến</span>
          <span aria-hidden>·</span>
          <span className={cn(model.counts.openAlerts > 0 && "text-attention")}>
            {model.counts.openAlerts} cảnh báo mở
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" aria-hidden />
          {updatedLabel}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label="Làm mới số liệu"
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} aria-hidden />
          Làm mới
        </Button>
      </div>
    </div>
  );
}

function AlertStrip({ alerts, houses }: { alerts: AlertItem[]; houses: HouseStatus[] }) {
  if (alerts.length === 0) {
    const attentionHouses = houses.filter(
      (house) => house.level === "attention" || house.level === "critical",
    );
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 font-medium text-normal">
          <span className="h-2 w-2 rounded-full bg-normal" aria-hidden />
          Không có cảnh báo mở
        </span>
        <span aria-hidden>·</span>
        {attentionHouses.length === 0 ? (
          <span>Tất cả chuồng trong ngưỡng nhiệt độ cấu hình.</span>
        ) : (
          <span>
            {attentionHouses.length} chuồng vượt ngưỡng nhiệt độ nhưng chưa có cảnh báo được tạo:{" "}
            {attentionHouses.map((house) => house.code).join(", ")}.
          </span>
        )}
      </div>
    );
  }

  const [first, ...rest] = alerts;
  if (!first) {
    return null;
  }
  const critical = first.severity === "critical";
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border px-4 py-3 text-sm",
        critical
          ? "border-critical/40 bg-critical/10 text-critical"
          : "border-attention/40 bg-attention/10 text-attention",
      )}
    >
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
      <span className="font-semibold">{first.houseCode}</span>
      <span>{first.title}</span>
      <span className="text-xs">
        {first.minutesAgo <= 1 ? "Vừa xảy ra" : `${first.minutesAgo} phút trước`}
        {rest.length > 0 ? ` · và ${rest.length} cảnh báo khác` : ""}
      </span>
      <a
        href={first.houseId ? `#/houses/${first.houseId}` : "#/houses"}
        className="ml-auto shrink-0 font-semibold underline underline-offset-4"
      >
        Xem chi tiết
      </a>
    </div>
  );
}

type FarmMapLevelKey = TempLevel | "empty";

function FarmMap({ houses }: { houses: HouseStatus[] }) {
  const [gridRef, gridInView] = useInViewOnce<HTMLDivElement>(0.2);
  const [legendHover, setLegendHover] = useState<FarmMapLevelKey | null>(null);
  const [cardHover, setCardHover] = useState<FarmMapLevelKey | null>(null);

  return (
    <Card className="cine-sheen flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Sơ đồ trang trại</CardTitle>
        <span className="text-xs text-muted-foreground">Màu = mức nhiệt độ hiện tại</span>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between">
        <div ref={gridRef} className="cine-stagger grid grid-cols-1 gap-3 sm:grid-cols-2">
          {houses.map((house, index) => {
            const key: FarmMapLevelKey = house.level ?? "empty";
            return (
              <HouseCard
                key={house.id}
                house={house}
                index={index}
                inView={gridInView}
                highlighted={legendHover !== null && legendHover === key}
                dimmed={legendHover !== null && legendHover !== key}
                onHoverChange={(hovering) => setCardHover(hovering ? key : null)}
              />
            );
          })}
        </div>
        <Legend activeLevel={legendHover ?? cardHover} onHoverLevel={setLegendHover} />
      </CardContent>
    </Card>
  );
}

function HouseCard({
  house,
  index,
  inView,
  highlighted,
  dimmed,
  onHoverChange,
}: {
  house: HouseStatus;
  index: number;
  inView: boolean;
  highlighted: boolean;
  dimmed: boolean;
  onHoverChange: (hovering: boolean) => void;
}) {
  const { reduced } = useMotionPreference();
  const level = house.level;
  const accent: Record<TempLevel, string> = {
    normal: "border-normal/40 hover:border-normal/75",
    attention: "border-attention/50 hover:border-attention/80",
    critical: "border-critical/50 hover:border-critical/80",
    cold: "border-cold/40 hover:border-cold/75",
  };
  const highlightRing: Record<TempLevel, string> = {
    normal: "border-normal/85 ring-1 ring-inset ring-normal/45",
    attention: "border-attention/90 ring-1 ring-inset ring-attention/50",
    critical: "border-critical/90 ring-1 ring-inset ring-critical/50",
    cold: "border-cold/85 ring-1 ring-inset ring-cold/45",
  };
  const thermalGlow: Record<TempLevel, string> = {
    normal: "bg-normal/14",
    attention: "bg-attention/16",
    critical: "bg-critical/18",
    cold: "bg-cold/14",
  };
  const tempColor: Record<TempLevel, string> = {
    normal: "text-normal",
    attention: "text-attention",
    critical: "text-critical",
    cold: "text-cold",
  };
  const minutes = minutesSince(house.measuredAt);
  const updatedLabel =
    minutes === null
      ? "chưa có dữ liệu"
      : minutes <= 1
        ? "vừa cập nhật"
        : `cập nhật ${minutes} phút trước`;
  const delayMs = index * 90;
  const needsAlertDot = level === "attention" || level === "critical";

  return (
    <a
      href={`#/houses/${house.id}`}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      onFocus={() => onHoverChange(true)}
      onBlur={() => onHoverChange(false)}
      className={cn(
        "group relative flex flex-col gap-2 overflow-hidden rounded-md border bg-secondary/40 p-4 transition-[transform,background-color,border-color,box-shadow,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-secondary/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        level ? accent[level] : "border-border hover:border-foreground/30",
        !reduced && "hover:-translate-y-0.5",
        highlighted &&
          (level
            ? highlightRing[level]
            : "border-foreground/50 ring-1 ring-inset ring-foreground/25"),
        highlighted && !reduced && "-translate-y-0.5 bg-secondary/75",
        dimmed && "opacity-40",
      )}
    >
      {/* Quầng sáng nhiệt nền góc trên theo trạng thái nhiệt độ */}
      {level ? (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl transition-opacity duration-300",
            thermalGlow[level],
            highlighted ? "opacity-100" : "opacity-60 group-hover:opacity-100",
          )}
        />
      ) : null}

      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-sm font-bold uppercase tracking-wide text-foreground">
          {house.code}
          <ChevronRight
            className={cn(
              "h-3.5 w-3.5 text-muted-foreground opacity-0 transition-[transform,opacity] duration-200 group-hover:opacity-100",
              !reduced && "-translate-x-1 group-hover:translate-x-0",
            )}
            aria-hidden
          />
        </span>
        {level ? (
          <Badge variant={LEVEL_VARIANT[level]} className="inline-flex items-center gap-1.5">
            {needsAlertDot ? (
              <span
                aria-hidden
                className={cn(
                  "timeline-due-dot h-1.5 w-1.5 rounded-full",
                  level === "critical" ? "bg-critical" : "bg-attention",
                )}
              />
            ) : null}
            {TEMP_LEVEL_LABELS[level]}
          </Badge>
        ) : (
          <Badge variant="outline">Chưa có dữ liệu</Badge>
        )}
      </div>
      <div className="relative z-10 flex items-baseline gap-1">
        <span
          className={cn(
            "font-mono text-3xl font-bold tabular",
            level ? tempColor[level] : "text-muted-foreground",
          )}
        >
          {house.temp === null ? (
            "—"
          ) : (
            <SmoothNumber
              value={house.temp}
              decimals={1}
              active={inView}
              delay={delayMs}
              duration={1050}
            />
          )}
        </span>
        <span className="text-sm text-muted-foreground">°C</span>
      </div>
      <div className="relative z-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>
          Ẩm{" "}
          {house.humidity === null ? (
            "—"
          ) : (
            <SmoothNumber
              value={Math.round(house.humidity)}
              suffix="%"
              active={inView}
              delay={delayMs}
              duration={1050}
            />
          )}
        </span>
        <span aria-hidden>·</span>
        <span>
          NH₃{" "}
          {house.nh3 === null ? (
            "—"
          ) : (
            <SmoothNumber
              value={Math.round(house.nh3)}
              suffix=" ppm"
              active={inView}
              delay={delayMs}
              duration={1050}
            />
          )}
        </span>
      </div>
      <div className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-border/60 pt-2 text-xs text-muted-foreground">
        {house.flock ? (
          <span className="inline-flex items-center gap-1 text-foreground/90">
            <Bird className="h-3.5 w-3.5" aria-hidden />
            {STAGE_LABELS[house.flock.stage]} · {house.flock.ageInDays} ngày ·{" "}
            {house.flock.currentCount.toLocaleString("vi-VN")} con
          </span>
        ) : (
          <span>Chưa có đàn</span>
        )}
        <span className="inline-flex items-center gap-1">
          {house.dataState === "stale" ? <Badge variant="outline">Dữ liệu cũ</Badge> : null}
          {house.deviceCode ? `${house.deviceCode} · ` : ""}
          {updatedLabel}
        </span>
      </div>
    </a>
  );
}

const LEGEND_ITEMS: Array<{ key: FarmMapLevelKey; label: string; dotClass: string }> = [
  { key: "normal", label: TEMP_LEVEL_LABELS.normal, dotClass: "bg-normal" },
  { key: "attention", label: TEMP_LEVEL_LABELS.attention, dotClass: "bg-attention" },
  { key: "critical", label: TEMP_LEVEL_LABELS.critical, dotClass: "bg-critical" },
  { key: "cold", label: TEMP_LEVEL_LABELS.cold, dotClass: "bg-cold" },
  { key: "empty", label: "Chưa có dữ liệu", dotClass: "bg-muted-foreground/40" },
];

function Legend({
  activeLevel,
  onHoverLevel,
}: {
  activeLevel: FarmMapLevelKey | null;
  onHoverLevel: (level: FarmMapLevelKey | null) => void;
}) {
  return (
    <div
      className="mt-4 flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground"
      role="group"
      aria-label="Chú giải mức nhiệt độ — rê chuột để làm nổi chuồng tương ứng"
    >
      {LEGEND_ITEMS.map((item) => {
        const active = activeLevel === item.key;
        return (
          <button
            key={item.key}
            type="button"
            onMouseEnter={() => onHoverLevel(item.key)}
            onMouseLeave={() => onHoverLevel(null)}
            onFocus={() => onHoverLevel(item.key)}
            onBlur={() => onHoverLevel(null)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              active
                ? "bg-secondary/80 font-medium text-foreground"
                : "hover:bg-secondary/50 hover:text-foreground",
            )}
          >
            <span
              className={cn(
                "h-2.5 w-2.5 rounded-full transition-transform duration-200",
                item.dotClass,
                active && "scale-125",
              )}
              aria-hidden
            />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

function RiskGauge({
  score,
  strokeColor,
  toneClass,
  animate,
}: {
  score: number;
  strokeColor: string;
  toneClass: string;
  animate: boolean;
}) {
  const clamped = Math.min(100, Math.max(0, score));
  const cx = 70;
  const cy = 68;
  const r = 52;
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
    animate: animate && clamped > 0,
    duration: 850,
    delay: 80,
  });

  return (
    <div className="relative h-[82px] w-[140px] shrink-0">
      <svg
        viewBox="0 0 140 82"
        className="block h-full w-full overflow-visible"
        role="img"
        aria-label={`Chỉ số rủi ro ${clamped} trên 100`}
      >
        <path
          d={trackPath}
          fill="none"
          stroke="var(--border)"
          strokeWidth={7.5}
          strokeLinecap="round"
        />
        {clamped > 0 ? (
          <>
            <path
              ref={pathRef}
              d={activePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth={7.5}
              strokeLinecap="round"
            />
            <g ref={dotRef} transform={`translate(${endX.toFixed(2)} ${endY.toFixed(2)})`}>
              <circle cx={0} cy={0} r={7} fill={strokeColor} opacity={0.22} />
              <circle cx={0} cy={0} r={3.5} fill={strokeColor} />
            </g>
          </>
        ) : null}
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-0.5 flex flex-col items-center leading-none">
        <span className={cn("font-mono text-3xl font-semibold tabular", toneClass)}>
          <CountUpValue value={clamped} />
        </span>
        <span className="mt-1 text-[11px] font-medium text-muted-foreground">/ 100</span>
      </div>
    </div>
  );
}

function RiskCard({ model }: { model: DashboardModel }) {
  const [gaugeRef, gaugeInView] = useInViewOnce<HTMLDivElement>(0.35);
  const { score, label, note, factors } = model.risk;
  const tone = score >= 75 ? "text-critical" : score >= 45 ? "text-attention" : "text-normal";
  const strokeColor =
    score >= 75 ? "var(--critical)" : score >= 45 ? "var(--attention)" : "var(--normal)";

  return (
    <div ref={gaugeRef}>
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Mức rủi ro</CardTitle>
          <Badge variant={score >= 75 ? "critical" : score >= 45 ? "attention" : "normal"}>
            {label}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-4 sm:flex-nowrap">
            <RiskGauge
              score={score}
              strokeColor={strokeColor}
              toneClass={tone}
              animate={gaugeInView}
            />
            <ul className="min-w-0 flex-1 space-y-1.5 text-sm text-foreground/90">
              {factors.map((factor) => (
                <li key={factor} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground"
                    aria-hidden
                  />
                  <span>{factor}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="border-t border-border/60 pt-2 text-xs leading-relaxed text-muted-foreground">
            {note}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function AiJobsCard({ model }: { model: DashboardModel }) {
  return (
    <Card className="flex h-full flex-1 flex-col">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Phân tích AI</CardTitle>
        <Badge variant="default">
          <Sparkles className="h-3 w-3" aria-hidden />
          AI
        </Badge>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-3">
        {model.aiJobs.length === 0 ? (
          <div className="py-1 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Chưa có lượt phân tích nào</p>
            <p className="mt-1 text-xs leading-relaxed">
              Job phân tích ảnh/camera của AI service sẽ xuất hiện ở đây kèm mô hình và trạng thái.
              Hiện backend chưa ghi nhận job nào.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {model.aiJobs.slice(0, 3).map((job) => (
              <li key={job.id} className="rounded-md bg-secondary/60 px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{job.taskLabel}</span>
                  <Badge variant="outline">{job.statusLabel}</Badge>
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {job.modelName} · {minutesSince(job.createdAt) ?? 0} phút trước
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
          <span>Trạng thái hàng đợi: sẵn sàng</span>
          <a
            href="#/camera"
            className="inline-flex items-center gap-0.5 font-semibold text-primary-text underline-offset-4 hover:underline"
          >
            Camera & AI Vision
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

function AiRecommendationsCard({ model, isDemo }: { model: DashboardModel; isDemo: boolean }) {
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
          setLiveItems(nested.flat().slice(0, 3));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isDemo, model.houses]);

  const items: Array<{ houseCode: string; rec: ControlDecision }> = isDemo
    ? [
        ...(DEMO_RECOMMENDATIONS["h-a"] ?? []).map((rec) => ({ houseCode: "CHUỒNG A", rec })),
        ...(DEMO_RECOMMENDATIONS["h-b"] ?? []).map((rec) => ({ houseCode: "CHUỒNG B", rec })),
      ].slice(0, 3)
    : liveItems;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Đề xuất điều khiển (AI hỗ trợ)</CardTitle>
        <Badge variant="attention">
          <SlidersHorizontal className="h-3 w-3" aria-hidden />
          AI_ASSISTED
        </Badge>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-3">
        {items.length === 0 ? (
          <p className="py-2 text-xs leading-relaxed text-muted-foreground">
            Chưa có đề xuất điều khiển mới từ AI. Hệ thống chỉ gợi ý và chờ con người phê duyệt
            (không tự động chạy theo quy tắc DEC-015).
          </p>
        ) : (
          <ul className="space-y-2">
            {items.map(({ houseCode, rec }) => {
              const st = recommendationStatus(rec.decision);
              return (
                <li
                  key={rec.id}
                  className="rounded-md border border-border/60 bg-secondary/45 px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{houseCode}</span>
                    <Badge
                      variant={
                        st === "PENDING_APPROVAL"
                          ? "attention"
                          : st === "ACCEPTED"
                            ? "normal"
                            : "outline"
                      }
                    >
                      {st === "PENDING_APPROVAL"
                        ? "Chờ duyệt"
                        : st === "ACCEPTED"
                          ? "Đã duyệt"
                          : st === "REJECTED"
                            ? "Đã từ chối"
                            : "Gợi ý"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    {recommendationSummary(rec.decision)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
          <span>Con người phê duyệt trước khi phát lệnh</span>
          <a
            href="#/control"
            className="inline-flex items-center gap-0.5 font-semibold text-primary-text underline-offset-4 hover:underline"
          >
            Duyệt đề xuất
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

function FlockLifecycleOverviewCard({ houses }: { houses: HouseStatus[] }) {
  const [listRef, listInView] = useInViewOnce<HTMLUListElement>(0.2);
  const activeFlocks = houses
    .filter((house) => house.flock !== null)
    .map((house) => ({ houseCode: house.code, flock: house.flock! }));

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Tiến độ đàn đang nuôi (Chu kỳ 42 ngày)</CardTitle>
        <Badge variant="outline">{activeFlocks.length} đàn</Badge>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-3">
        {activeFlocks.length === 0 ? (
          <p className="py-2 text-xs text-muted-foreground">
            Hiện chưa có đàn gà nào ở trạng thái đang nuôi.
          </p>
        ) : (
          <ul ref={listRef} className="space-y-2.5">
            {activeFlocks.map(({ houseCode, flock }, index) => {
              const pct = Math.min(100, Math.max(4, Math.round((flock.ageInDays / 42) * 100)));
              const survivalNum =
                flock.initialCount > 0 ? (flock.currentCount / flock.initialCount) * 100 : null;
              const delayMs = index * 130;
              return (
                <li key={flock.id}>
                  <a
                    href={`#/flocks/${flock.id}`}
                    className="group block rounded-md border border-border/60 bg-secondary/45 px-3 py-2 text-xs transition-colors duration-200 hover:border-primary/45 hover:bg-secondary/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground transition-colors duration-200 group-hover:text-primary-text">
                        {houseCode} · <span className="font-mono">{flock.code}</span>
                      </span>
                      <span className="text-muted-foreground tabular">
                        {STAGE_LABELS[flock.stage]} ·{" "}
                        <SmoothNumber
                          value={flock.ageInDays}
                          active={listInView}
                          delay={delayMs}
                          duration={1200}
                        />
                        /42 ngày
                      </span>
                    </div>
                    <AnimatedProgressBar
                      percent={pct}
                      active={listInView}
                      delayMs={delayMs}
                      durationMs={1200}
                      sheen
                      trackClassName="mt-1.5 h-1.5 w-full"
                      barClassName={cn(
                        "transition-[filter] duration-200 group-hover:brightness-110",
                        flock.stage === "BROODING"
                          ? "bg-attention"
                          : flock.stage === "GROWING"
                            ? "bg-cold"
                            : "bg-primary",
                      )}
                    />
                    <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground tabular">
                      <span>
                        {flock.currentCount.toLocaleString("vi-VN")} /{" "}
                        {flock.initialCount.toLocaleString("vi-VN")} con
                      </span>
                      <span>
                        Tỷ lệ sống{" "}
                        {survivalNum !== null ? (
                          <SmoothNumber
                            value={survivalNum}
                            decimals={1}
                            suffix="%"
                            active={listInView}
                            delay={delayMs}
                            duration={1200}
                          />
                        ) : (
                          "—"
                        )}
                      </span>
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
          <span>Theo dõi tăng trưởng & nhật ký cám/nước</span>
          <a
            href="#/flocks"
            className="inline-flex items-center gap-0.5 font-semibold text-primary-text underline-offset-4 hover:underline"
          >
            Quản lý đàn gà
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

function MetricGrid({ model }: { model: DashboardModel }) {
  const metrics = [
    ...model.metrics,
    {
      key: "flock",
      label: "Đàn đang nuôi",
      value: String(model.flockSummary.flocks),
      unit: "đàn",
      note: `${model.flockSummary.birds.toLocaleString("vi-VN")} con · ${model.flockSummary.housesWithoutFlock} chuồng trống`,
      tone: "default" as const,
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => (
        <Reveal key={metric.key} className="h-full">
          <MetricCard metric={metric} />
        </Reveal>
      ))}
    </div>
  );
}

function MetricCard({ metric }: { metric: DashboardModel["metrics"][number] & { key: string } }) {
  const [ref, inView] = useInViewOnce<HTMLDivElement>(0.5);
  const target = parseMetricNumber(String(metric.value));
  const decimals = metricDecimals(String(metric.value));
  const counted = useCountUp(target, inView);
  const display =
    target === null || counted === null ? metric.value : formatMetricNumber(counted, decimals);

  return (
    <div ref={ref} className="h-full">
      <Card className="h-full">
        <CardContent className="pt-4">
          <div className="text-xs font-medium text-muted-foreground">{metric.label}</div>
          <div className="mt-1 flex items-baseline gap-1">
            <span
              className={cn(
                "font-mono text-2xl font-semibold tabular",
                metric.tone === "critical"
                  ? "text-critical"
                  : metric.tone === "attention"
                    ? "text-attention"
                    : "text-foreground",
              )}
            >
              {display}
            </span>
            {metric.unit ? (
              <span className="text-sm text-muted-foreground">{metric.unit}</span>
            ) : null}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">{metric.note}</div>
        </CardContent>
      </Card>
    </div>
  );
}

function TempChartCard({ model }: { model: DashboardModel }) {
  const withData = model.seriesSets.filter((set) => set.sampleCount > 0);
  const [selectedId, setSelectedId] = useState<string | null>(withData[0]?.houseId ?? null);
  const [hours, setHours] = useState(0);
  const [chartRef, chartInView] = useInViewOnce<HTMLDivElement>(0.5);
  const { reduced } = useMotionPreference();
  const selected =
    withData.find((set) => set.houseId === selectedId) ??
    withData[0] ??
    model.seriesSets[0] ??
    null;
  const spanHours = selected ? seriesSpanHours(selected.points).spanHours : 0;
  const allHours = Math.max(3, Math.round(spanHours));
  const rangeHours = hours === 0 ? allHours : Math.min(hours, allHours);

  return (
    <Card>
      <CardHeader className="flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle>Nhiệt độ chuồng — {rangeHours} giờ</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            {selected ? <SeriesCaption set={selected} /> : "Chưa có nguồn dữ liệu lịch sử"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          <SlidingTabs
            role="group"
            ariaLabel="Khoảng thời gian hiển thị"
            size="sm"
            framed
            value={String(hours)}
            onChange={(next) => setHours(Number(next))}
            items={[
              { value: "0", label: "Tất cả" },
              { value: "12", label: "12 giờ", disabled: 12 > spanHours },
              { value: "6", label: "6 giờ", disabled: 6 > spanHours },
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
          <div className="px-2 py-10 text-center text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Chưa đủ dữ liệu để vẽ biểu đồ</p>
            <p className="mt-1 text-xs">
              {selected?.houseCode ?? "Chuồng này"} mới có {selected?.sampleCount ?? 0} điểm trong
              24 giờ — cần ít nhất 2 điểm. Dữ liệu sẽ tự hiện khi thiết bị gửi thêm cảm biến.
            </p>
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-primary" aria-hidden />
            Nhiệt độ thực tế
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-4 border-t border-dashed border-muted-foreground" aria-hidden />
            Nét đứt = ngưỡng chú ý 27°C
          </span>
          <span className="ml-auto hidden sm:inline">Lăn chuột trên biểu đồ để đổi khung giờ</span>
        </div>
      </CardContent>
    </Card>
  );
}

function SeriesCaption({ set }: { set: SeriesSet }) {
  const temps = set.points.map((point) => point.temp).filter((v) => Number.isFinite(v));
  if (temps.length === 0) {
    return (
      <>
        {set.houseCode} · chưa có dữ liệu nhiệt độ · {set.sampleCount} điểm thật từ{" "}
        <span className="font-mono text-xs">/reports/houses/…/environment</span>
      </>
    );
  }
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  return (
    <>
      {set.houseCode} · đỉnh {formatVn(max)}°C / đáy {formatVn(min)}°C · {set.sampleCount} điểm thật
      từ <span className="font-mono text-xs">/reports/houses/…/environment</span>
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
  const [width, setWidth] = useState(560);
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

  const height = width < 520 ? 210 : 250;
  const padLeft = 34;
  const padRight = 48;
  const padTop = 16;
  const padBottom = 30;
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
  const { pathRef, dotRef, areaRef } = usePathDraw({
    pathD: linePath,
    endPoint: lastCoord,
    animate,
    duration: 900,
    delay: 100,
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

  return (
    <div ref={wrapRef} className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="block max-w-full select-none"
        role="img"
        aria-label={`Biểu đồ nhiệt độ ${hours} giờ, từ ${formatVn(rawMin)} đến ${formatVn(rawMax)} độ C`}
      >
        <defs>
          <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.22" />
            <stop offset="85%" stopColor="var(--primary)" stopOpacity="0.03" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {gridValues.map((temp) => (
          <g key={temp}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y(temp)}
              y2={y(temp)}
              stroke="var(--border)"
              strokeWidth={1}
              strokeDasharray={temp === threshold ? "4 4" : undefined}
            />
            <text
              x={width - padRight + 8}
              y={y(temp) + 4}
              fill="var(--muted-foreground)"
              fontSize={11}
            >
              {temp}°
            </text>
          </g>
        ))}

        {/* vạch dọc ngăn từng khung thời gian */}
        {points.map((point, index) =>
          index === 0 ? null : (
            <line
              key={`tick-${point.time}-${index}`}
              x1={x(index)}
              x2={x(index)}
              y1={padTop}
              y2={baseline}
              stroke="var(--border)"
              strokeWidth={1}
              strokeDasharray="2 5"
              opacity={0.55}
            />
          ),
        )}

        <path ref={areaRef} d={areaPath} fill={`url(#${areaGradId})`} />
        <path
          ref={pathRef}
          d={linePath}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g
          ref={dotRef}
          transform={`translate(${lastCoord.x.toFixed(2)} ${lastCoord.y.toFixed(2)})`}
        >
          <circle cx={0} cy={0} r={6.5} fill="var(--primary)" opacity={0.22} />
          <circle cx={0} cy={0} r={3.25} fill="var(--primary)" />
        </g>

        {labelIndices.map((index) => (
          <text
            key={`label-${points[index]!.time}-${index}`}
            x={x(index)}
            y={height - 9}
            textAnchor="middle"
            fill="var(--muted-foreground)"
            fontSize={11}
          >
            {points[index]!.time}
          </text>
        ))}
        <text
          x={lastX}
          y={height - 9}
          textAnchor="end"
          fill="var(--muted-foreground)"
          fontSize={11}
        >
          {points[points.length - 1]?.time}
        </text>
      </svg>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-11 w-full" />
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Skeleton className="h-80" />
        <div className="grid gap-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-36" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-64" />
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
    <div className="mx-auto max-w-md rounded-md border border-border bg-card p-8 text-center">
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
    <div className="mx-auto max-w-md rounded-md border border-border bg-card p-8 text-center">
      <div className="text-3xl" aria-hidden>
        🏠
      </div>
      <h2 className="mt-3 text-base font-bold text-foreground">
        {isStaffOnly ? "Chưa được phân công chuồng" : "Chưa có dữ liệu"}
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
