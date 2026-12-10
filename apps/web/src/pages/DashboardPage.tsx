import { AlertTriangle, FlaskConical, RefreshCw, TrendingUp } from "lucide-react";
import type { ChartPoint, DashboardModel, HouseStatus } from "../api/dashboard";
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

export function DashboardPage() {
  const { status, model, error, source, loadLive, loadDemo } = useDashboard();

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
    <div className="space-y-4 motion-safe-fade">
      {source === "demo" ? <DemoBanner /> : null}
      <AlertStrip model={model} />
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <FarmMap houses={model.houses} />
        <AiCard model={model} />
      </div>
      <MetricCards model={model} />
      <TempChartCard model={model} />
    </div>
  );
}

function DemoBanner() {
  return (
    <div className="flex items-center gap-2 rounded-md border border-attention/40 bg-attention/10 px-3 py-2 text-sm text-attention">
      <FlaskConical className="h-4 w-4 shrink-0" aria-hidden />
      Đang xem dữ liệu mẫu (backend chưa kết nối).
    </div>
  );
}

function AlertStrip({ model }: { model: DashboardModel }) {
  if (model.alerts.length === 0) {
    return null;
  }
  const first = model.alerts[0];
  if (!first) {
    return null;
  }
  const critical = first.severity === "critical";
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border px-4 py-3 text-sm",
        critical ? "border-critical/40 bg-critical/10 text-critical" : "border-attention/40 bg-attention/10 text-attention",
      )}
    >
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
      <span className="font-semibold">{first.houseCode}</span>
      <span>{first.message}</span>
      <span className="text-xs opacity-80">
        Kéo dài {first.minutesAgo} phút · cảm biến {first.sensorCode}
      </span>
      <a
        href={`#/houses/${first.houseCode}`}
        className="ml-auto shrink-0 font-semibold underline underline-offset-4"
      >
        Xem chi tiết
      </a>
    </div>
  );
}

function FarmMap({ houses }: { houses: HouseStatus[] }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Sơ đồ trang trại</CardTitle>
        <span className="text-xs text-muted-foreground">Màu = nhiệt độ hiện tại</span>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
  return (
    <a
      href={`#/houses/${house.id}`}
      className={cn(
        "flex flex-col gap-2 rounded-md border bg-secondary/40 p-4 transition-colors duration-200 hover:bg-secondary",
        accent[house.level],
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold uppercase tracking-wide text-foreground">{house.code}</span>
        <Badge variant={LEVEL_VARIANT[house.level]}>{TEMP_LEVEL_LABELS[house.level]}</Badge>
      </div>
      <div className={cn("text-3xl font-bold tabular", tempColor[house.level])}>
        {house.temp.toFixed(1).replace(".", ",")}°C
      </div>
      <div className="text-xs text-muted-foreground">
        Ẩm {Math.round(house.humidity)}% · NH₃ {Math.round(house.nh3)} ppm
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
    </div>
  );
}

function AiCard({ model }: { model: DashboardModel }) {
  const title =
    model.alerts.length > 0 ? `Đề xuất cho ${model.alerts[0]?.houseCode ?? "trại"}` : "Đề xuất";
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>AI Insights</CardTitle>
        <Badge variant="default">AI</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="font-mono text-4xl font-semibold tabular text-foreground">
            {model.riskScore}
          </span>
          <div className="leading-tight">
            <div className="text-xs text-muted-foreground">Điểm rủi ro</div>
            <div className="text-xs font-semibold text-foreground">{model.riskTrend}</div>
          </div>
        </div>

        <div className="rounded-md bg-secondary/60 p-3">
          <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <TrendingUp className="h-4 w-4 text-attention" aria-hidden />
            {title}
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">{model.recommendation}</p>
        </div>

        <div className="flex gap-2">
          <Button size="sm">Áp dụng</Button>
          <Button size="sm" variant="ghost">
            Bỏ qua
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function MetricCards({ model }: { model: DashboardModel }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {model.metrics.map((metric) => (
        <Card key={metric.key}>
          <CardContent className="pt-4">
            <div className="text-xs font-medium text-muted-foreground">{metric.label}</div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-mono text-2xl font-semibold tabular text-foreground">{metric.value}</span>
              {metric.unit ? (
                <span className="text-sm text-muted-foreground">{metric.unit}</span>
              ) : null}
            </div>
            {metric.delta ? (
              <div className="mt-1 text-xs text-muted-foreground">{metric.delta}</div>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function TempChartCard({ model }: { model: DashboardModel }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Nhiệt độ chuồng trại — 24 giờ</CardTitle>
        <span className="text-xs text-muted-foreground">Ngưỡng chú ý 27°C</span>
      </CardHeader>
      <CardContent>
        <TempChart series={model.series} />
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-primary" aria-hidden />
            Nhiệt độ thực tế
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-4 border-t border-dashed border-muted-foreground" aria-hidden />
            Nét đứt = ngưỡng chú ý
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function TempChart({ series }: { series: ChartPoint[] }) {
  const width = 560;
  const height = 200;
  const padX = 28;
  const padTop = 12;
  const padBottom = 26;
  const minTemp = 22;
  const maxTemp = 32;
  const threshold = 27;

  const x = (index: number) => padX + (index / (series.length - 1)) * (width - padX * 2);
  const y = (temp: number) =>
    padTop + ((maxTemp - temp) / (maxTemp - minTemp)) * (height - padTop - padBottom);

  const linePoints = series.map((point, index) => `${x(index)},${y(point.temp)}`).join(" ");
  const areaPoints = `${x(0)},${height - padBottom} ${linePoints} ${x(series.length - 1)},${height - padBottom}`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Biểu đồ nhiệt độ 24 giờ">
      {[24, 27, 30].map((temp) => (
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
      <polygon points={areaPoints} fill="var(--primary)" opacity={0.08} />
      <polyline points={linePoints} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinejoin="round" />
      {series.map((point, index) => (
        <circle key={point.time} cx={x(index)} cy={y(point.temp)} r={2.5} fill="var(--primary)" />
      ))}
      {series.map((point, index) =>
        index % 2 === 0 ? (
          <text
            key={point.time}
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
    </svg>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-11 w-full" />
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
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
          <Button>Đến Trang trại</Button>
        </a>
        <Button variant="outline" onClick={onDemo}>
          Xem dữ liệu mẫu
        </Button>
      </div>
    </div>
  );
}
