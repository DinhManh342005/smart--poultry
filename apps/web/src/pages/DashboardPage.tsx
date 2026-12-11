import { useState } from "react";
import {
  AlertTriangle,
  Bird,
  ChevronRight,
  Clock,
  FlaskConical,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import type {
  AlertItem,
  ChartPoint,
  DashboardModel,
  HouseStatus,
  SeriesSet,
} from "../api/dashboard";
import { formatVn, minutesSince } from "../api/dashboard";
import { useDashboard } from "../hooks/useDashboard";
import { cn } from "../lib/utils";
import { TEMP_LEVEL_LABELS, type TempLevel } from "../lib/temperature";
import { Badge } from "../components/ui/badge";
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
  const { status, model, error, source, refreshing, loadLive, loadDemo, refresh } = useDashboard();

  if (status === "loading") {
    return <DashboardSkeleton />;
  }
  if (status === "error") {
    return <DashboardError message={error} onRetry={loadLive} onDemo={loadDemo} />;
  }
  if (status === "empty" || !model) {
    return <DashboardEmpty onDemo={loadDemo} />;
  }
  return (
    <div className="cine-page space-y-4 motion-safe-fade">
      {source === "demo" ? <DemoBanner /> : null}
      <SummaryBar model={model} refreshing={refreshing} onRefresh={refresh} />
      <AlertStrip alerts={model.alerts} houses={model.houses} />
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <FarmMap houses={model.houses} />
        <div className="grid content-start gap-4">
          <RiskCard model={model} />
          <AiJobsCard model={model} />
        </div>
      </div>
      <MetricGrid model={model} />
      <TempChartCard model={model} />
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
      <span className="text-xs opacity-80">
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

function FarmMap({ houses }: { houses: HouseStatus[] }) {
  return (
    <Card className="cine-sheen">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Sơ đồ trang trại</CardTitle>
        <span className="text-xs text-muted-foreground">Màu = mức nhiệt độ hiện tại</span>
      </CardHeader>
      <CardContent>
        <div className="cine-stagger grid grid-cols-1 gap-3 sm:grid-cols-2">
          {houses.map((house) => (
            <HouseCard key={house.id} house={house} />
          ))}
        </div>
        <Legend />
      </CardContent>
    </Card>
  );
}

function HouseCard({ house }: { house: HouseStatus }) {
  const level = house.level;
  const accent: Record<TempLevel, string> = {
    normal: "border-normal/40",
    attention: "border-attention/50",
    critical: "border-critical/50",
    cold: "border-cold/40",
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
  return (
    <a
      href={`#/houses/${house.id}`}
      className={cn(
        "flex flex-col gap-2 rounded-md border bg-secondary/40 p-4 transition-colors duration-200 hover:bg-secondary",
        level ? accent[level] : "border-border",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold uppercase tracking-wide text-foreground">
          {house.code}
        </span>
        {level ? (
          <Badge variant={LEVEL_VARIANT[level]}>{TEMP_LEVEL_LABELS[level]}</Badge>
        ) : (
          <Badge variant="outline">Chưa có dữ liệu</Badge>
        )}
      </div>
      <div className="flex items-baseline gap-1">
        <span
          className={cn(
            "font-mono text-3xl font-bold tabular",
            level ? tempColor[level] : "text-muted-foreground",
          )}
        >
          {house.temp === null ? "—" : formatVn(house.temp)}
        </span>
        <span className="text-sm text-muted-foreground">°C</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>Ẩm {house.humidity === null ? "—" : `${Math.round(house.humidity)}%`}</span>
        <span aria-hidden>·</span>
        <span>NH₃ {house.nh3 === null ? "—" : `${formatVn(house.nh3, 0)} ppm`}</span>
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-border/60 pt-2 text-xs text-muted-foreground">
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

function Legend() {
  return (
    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {(["normal", "attention", "critical", "cold"] as TempLevel[]).map((level) => (
        <span key={level} className="inline-flex items-center gap-1.5">
          <span
            className={cn(
              "h-2.5 w-2.5 rounded-full",
              level === "normal" && "bg-normal",
              level === "attention" && "bg-attention",
              level === "critical" && "bg-critical",
              level === "cold" && "bg-cold",
            )}
            aria-hidden
          />
          {TEMP_LEVEL_LABELS[level]}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/40" aria-hidden />
        Chưa có dữ liệu
      </span>
    </div>
  );
}

function RiskCard({ model }: { model: DashboardModel }) {
  const { score, label, note, factors } = model.risk;
  const tone = score >= 75 ? "text-critical" : score >= 45 ? "text-attention" : "text-normal";
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Mức rủi ro</CardTitle>
        <Badge variant={score >= 75 ? "critical" : score >= 45 ? "attention" : "normal"}>
          {label}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-baseline gap-2">
          <span className={cn("font-mono text-4xl font-semibold tabular", tone)}>{score}</span>
          <span className="text-xs text-muted-foreground">/ 100</span>
        </div>
        <ul className="space-y-1 text-sm text-foreground/90">
          {factors.map((factor) => (
            <li key={factor} className="flex items-start gap-2">
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground"
                aria-hidden
              />
              {factor}
            </li>
          ))}
        </ul>
        <p className="border-t border-border/60 pt-2 text-xs leading-relaxed text-muted-foreground">
          {note}
        </p>
      </CardContent>
    </Card>
  );
}

function AiJobsCard({ model }: { model: DashboardModel }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Phân tích AI</CardTitle>
        <Badge variant="default">
          <Sparkles className="h-3 w-3" aria-hidden />
          AI
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2">
        {model.aiJobs.length === 0 ? (
          <div className="rounded-md border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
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
    <div className="cine-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => (
        <Card key={metric.key}>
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
                {metric.value}
              </span>
              {metric.unit ? (
                <span className="text-sm text-muted-foreground">{metric.unit}</span>
              ) : null}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">{metric.note}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function TempChartCard({ model }: { model: DashboardModel }) {
  const withData = model.seriesSets.filter((set) => set.sampleCount > 0);
  const [selectedId, setSelectedId] = useState<string | null>(withData[0]?.houseId ?? null);
  const selected =
    withData.find((set) => set.houseId === selectedId) ??
    withData[0] ??
    model.seriesSets[0] ??
    null;

  return (
    <Card>
      <CardHeader className="flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle>Nhiệt độ chuồng — 24 giờ</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            {selected ? <SeriesCaption set={selected} /> : "Chưa có nguồn dữ liệu lịch sử"}
          </p>
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Chọn chuồng để xem biểu đồ">
          {model.seriesSets.map((set) => {
            const active = selected?.houseId === set.houseId;
            return (
              <button
                key={set.houseId}
                type="button"
                onClick={() => setSelectedId(set.houseId)}
                aria-pressed={active}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-200",
                  active
                    ? "border-primary/50 bg-primary/15 text-primary"
                    : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                {set.houseCode}
              </button>
            );
          })}
        </div>
      </CardHeader>
      <CardContent>
        {selected && selected.points.length >= 2 ? (
          <TempChart key={selected.houseId} series={selected.points} />
        ) : (
          <div className="rounded-md border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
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
        </div>
      </CardContent>
    </Card>
  );
}

function SeriesCaption({ set }: { set: SeriesSet }) {
  const temps = set.points.map((point) => point.temp);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  return (
    <>
      {set.houseCode} · đỉnh {formatVn(max)}°C / đáy {formatVn(min)}°C · {set.sampleCount} điểm thật
      từ <span className="font-mono text-[11px]">/reports/houses/…/environment</span>
    </>
  );
}

function TempChart({ series }: { series: ChartPoint[] }) {
  const width = 560;
  const height = 200;
  const padX = 30;
  const padTop = 12;
  const padBottom = 26;
  const threshold = 27;

  const temps = series.map((point) => point.temp);
  const rawMin = Math.min(...temps, threshold);
  const rawMax = Math.max(...temps, threshold);
  const minTemp = Math.floor(rawMin - 1);
  const maxTemp = Math.ceil(rawMax + 1);
  const span = Math.max(1, maxTemp - minTemp);

  const x = (index: number) => padX + (index / (series.length - 1)) * (width - padX * 2);
  const y = (temp: number) => padTop + ((maxTemp - temp) / span) * (height - padTop - padBottom);

  const linePoints = series.map((point, index) => `${x(index)},${y(point.temp)}`).join(" ");
  const areaPoints = `${x(0)},${height - padBottom} ${linePoints} ${x(series.length - 1)},${height - padBottom}`;
  const gridValues = [minTemp, threshold, maxTemp].filter(
    (value, index, list) => list.indexOf(value) === index,
  );

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full"
      role="img"
      aria-label={`Biểu đồ nhiệt độ 24 giờ, từ ${formatVn(rawMin)} đến ${formatVn(rawMax)} độ C`}
    >
      {gridValues.map((temp) => (
        <g key={temp}>
          <line
            x1={padX}
            x2={width - padX}
            y1={y(temp)}
            y2={y(temp)}
            stroke="var(--border)"
            strokeWidth={1}
            strokeDasharray={temp === threshold ? "4 4" : undefined}
          />
          <text x={width - padX + 6} y={y(temp) + 3} fill="var(--muted-foreground)" fontSize={10}>
            {temp}°
          </text>
        </g>
      ))}
      <polygon points={areaPoints} className="cine-area" fill="var(--primary)" opacity={0.08} />
      <polyline
        points={linePoints}
        pathLength={1}
        className="cine-draw"
        fill="none"
        stroke="var(--primary)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {series.map((point, index) => (
        <circle
          key={`${point.time}-${index}`}
          cx={x(index)}
          cy={y(point.temp)}
          r={2.5}
          fill="var(--primary)"
        />
      ))}
      {series.map((point, index) =>
        index % Math.max(1, Math.floor(series.length / 6)) === 0 &&
        index !== series.length - 1 &&
        x(index) < width - padX - 34 ? (
          <text
            key={`label-${point.time}-${index}`}
            x={x(index)}
            y={height - 8}
            textAnchor="middle"
            fill="var(--muted-foreground)"
            fontSize={10}
          >
            {point.time}
          </text>
        ) : null,
      )}
      <text
        x={x(series.length - 1)}
        y={height - 8}
        textAnchor="end"
        fill="var(--muted-foreground)"
        fontSize={10}
      >
        {series[series.length - 1]?.time}
      </text>
    </svg>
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

function DashboardEmpty({ onDemo }: { onDemo: () => void }) {
  return (
    <div className="mx-auto max-w-md rounded-md border border-border bg-card p-8 text-center">
      <div className="text-3xl" aria-hidden>
        🏠
      </div>
      <h2 className="mt-3 text-base font-bold text-foreground">Chưa có dữ liệu</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Trại chưa có trang trại hoặc chuồng trại nào. Hãy tạo trang trại đầu tiên để bắt đầu.
      </p>
      <div className="mt-4 flex justify-center gap-2">
        <a href="#/farms">
          <Button>
            Đến Trang trại
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Button>
        </a>
        <Button variant="outline" onClick={onDemo}>
          Xem dữ liệu mẫu
        </Button>
      </div>
    </div>
  );
}
