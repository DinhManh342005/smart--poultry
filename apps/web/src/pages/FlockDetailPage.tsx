import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  HeartPulse,
  Plus,
  RefreshCw,
} from "lucide-react";
import { api } from "../api/client";
import { DEMO_HOUSE_NAMES } from "../api/devices";
import {
  addDailyRecord,
  addFlockEvent,
  completeFlock,
  DEMO_DAILY_RECORDS,
  DEMO_FLOCK_EVENTS,
  DEMO_FLOCK_LIST,
  fetchDailyRecords,
  fetchFlock,
  fetchFlockEvents,
  survivalRatePercent,
} from "../api/flocks";
import {
  FLOCK_EVENT_TYPE_LABELS,
  FLOCK_SOURCE_LABELS,
  FLOCK_STAGE_LABELS,
  FLOCK_STATUS_LABELS,
} from "../api/labels";
import type {
  Flock,
  FlockDailyRecord,
  FlockEvent,
  FlockEventType,
  House,
  PageResponse,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { flockEventTone, flockStageTone, flockStatusTone } from "../components/badges";
import { FlockCarePanel } from "../components/FlockCarePanel";
import { CountUpValue, Reveal } from "../components/MotionPrimitives";
import { SlidingTabs } from "../components/SlidingTabs";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatDate, formatDateOnly, formatNumber } from "../lib/format";
import { cn } from "../lib/utils";

type FlockDetailTab = "daily" | "events" | "care";

const EVENT_TYPES: FlockEventType[] = [
  "MORTALITY",
  "CULLING",
  "VACCINATION",
  "TREATMENT",
  "MOVEMENT",
  "TRANSFER_OUT",
  "ADDITION",
  "OTHER",
];

const inputClass =
  "h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

function todayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function nowDatetimeLocal(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function FlockDetailPage({ flockId }: { flockId: string }) {
  const { token, user } = useAuth();
  const isDemo = token === "demo";
  const canManage =
    !isDemo && (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER") ?? false);
  const canRecord =
    !isDemo &&
    (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER" || role === "STAFF") ??
      false);

  const demoFlock = useMemo(
    () => DEMO_FLOCK_LIST.find((item) => item.id === flockId) ?? DEMO_FLOCK_LIST[0] ?? null,
    [flockId],
  );

  const [tab, setTab] = useState<FlockDetailTab>("daily");
  const [flock, setFlock] = useState<Flock | null>(isDemo ? demoFlock : null);
  const [houses, setHouses] = useState<House[]>([]);
  const [dailyRecords, setDailyRecords] = useState<FlockDailyRecord[]>(
    isDemo ? (DEMO_DAILY_RECORDS[flockId] ?? DEMO_DAILY_RECORDS[demoFlock?.id ?? ""] ?? []) : [],
  );
  const [events, setEvents] = useState<FlockEvent[]>(
    isDemo ? (DEMO_FLOCK_EVENTS[flockId] ?? DEMO_FLOCK_EVENTS[demoFlock?.id ?? ""] ?? []) : [],
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(isDemo ? `demo|${flockId}` : null);
  const [error, setError] = useState<string | null>(null);

  const [confirmComplete, setConfirmComplete] = useState(false);
  const [completing, setCompleting] = useState(false);

  const [showDailyForm, setShowDailyForm] = useState(false);
  const [savingDaily, setSavingDaily] = useState(false);
  const [dailyForm, setDailyForm] = useState({
    recordDate: todayDateString(),
    averageWeight: "",
    feedAmount: "",
    waterAmount: "",
    mortalityCount: "0",
    cullCount: "0",
    notes: "",
  });

  const [showEventForm, setShowEventForm] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventForm, setEventForm] = useState({
    eventType: "VACCINATION" as FlockEventType,
    quantity: "0",
    occurredAt: nowDatetimeLocal(),
    reason: "",
  });

  const queryKey = `${flockId}|${reloadKey}`;
  const loading = !isDemo && loadedKey !== queryKey;

  useEffect(() => {
    if (isDemo) {
      return;
    }
    let cancelled = false;
    Promise.all([
      fetchFlock(flockId),
      fetchDailyRecords(flockId),
      fetchFlockEvents(flockId),
      api
        .get<PageResponse<House>>("/houses?page=0&size=100")
        .catch(() => ({ content: [] as House[] })),
    ])
      .then(([flockData, records, eventList, housePage]) => {
        if (!cancelled) {
          setFlock(flockData);
          setDailyRecords(records);
          setEvents(eventList);
          setHouses(housePage.content);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được chi tiết đàn gà");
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
  }, [isDemo, flockId, queryKey]);

  const shownFlock = isDemo ? demoFlock : flock;
  const shownRecords = isDemo ? (DEMO_DAILY_RECORDS[flockId] ?? []) : dailyRecords;
  const shownEvents = isDemo ? (DEMO_FLOCK_EVENTS[flockId] ?? []) : events;

  const houseName = (id?: string) => {
    if (!id) {
      return "—";
    }
    if (isDemo) {
      return DEMO_HOUSE_NAMES[id] ?? id;
    }
    return houses.find((house) => house.id === id)?.name ?? id;
  };

  const handleComplete = async () => {
    if (!shownFlock) {
      return;
    }
    setCompleting(true);
    setError(null);
    try {
      const updated = await completeFlock(shownFlock.id);
      setFlock(updated);
      setConfirmComplete(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể hoàn thành đàn");
    } finally {
      setCompleting(false);
    }
  };

  const handleAddDaily = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingDaily(true);
    setError(null);
    try {
      const parseOptionalNumber = (raw: string): number | undefined => {
        const trimmed = raw.trim();
        if (!trimmed) {
          return undefined;
        }
        const value = Number(trimmed);
        return Number.isFinite(value) ? value : undefined;
      };
      const avgWeight = parseOptionalNumber(dailyForm.averageWeight);
      const feed = parseOptionalNumber(dailyForm.feedAmount);
      const water = parseOptionalNumber(dailyForm.waterAmount);
      const mortality = parseOptionalNumber(dailyForm.mortalityCount);
      const cull = parseOptionalNumber(dailyForm.cullCount);
      await addDailyRecord(flockId, {
        recordDate: dailyForm.recordDate,
        ...(avgWeight !== undefined ? { averageWeight: avgWeight } : {}),
        ...(feed !== undefined ? { feedAmount: feed } : {}),
        ...(water !== undefined ? { waterAmount: water } : {}),
        ...(mortality !== undefined ? { mortalityCount: Math.trunc(mortality) } : {}),
        ...(cull !== undefined ? { cullCount: Math.trunc(cull) } : {}),
        sourceType: "MANUAL_ENTRY",
        ...(dailyForm.notes.trim() ? { notes: dailyForm.notes.trim() } : {}),
      });
      setShowDailyForm(false);
      setDailyForm({
        recordDate: todayDateString(),
        averageWeight: "",
        feedAmount: "",
        waterAmount: "",
        mortalityCount: "0",
        cullCount: "0",
        notes: "",
      });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được nhật ký ngày");
    } finally {
      setSavingDaily(false);
    }
  };

  const handleAddEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const quantity = Number.parseInt(eventForm.quantity, 10);
    if (!Number.isFinite(quantity) || quantity < 0) {
      setError("Số lượng sự kiện không hợp lệ.");
      return;
    }
    setSavingEvent(true);
    setError(null);
    try {
      const occurredAt = new Date(eventForm.occurredAt).toISOString();
      await addFlockEvent(flockId, {
        eventType: eventForm.eventType,
        quantity,
        occurredAt,
        ...(eventForm.reason.trim() ? { reason: eventForm.reason.trim() } : {}),
        sourceType: "MANUAL_ENTRY",
      });
      setShowEventForm(false);
      setEventForm({
        eventType: "VACCINATION",
        quantity: "0",
        occurredAt: nowDatetimeLocal(),
        reason: "",
      });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được sự kiện đàn");
    } finally {
      setSavingEvent(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner />
        Đang tải…
      </div>
    );
  }

  if (!shownFlock) {
    return (
      <div className="space-y-4">
        <a
          href="#/flocks"
          className="inline-block text-sm text-primary-text underline-offset-4 hover:underline"
        >
          ← Quay lại danh sách đàn
        </a>
        {error ? (
          <div
            role="alert"
            className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
          >
            {error}
          </div>
        ) : (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            Không tìm thấy đàn gà yêu cầu. Quay lại danh sách đàn để chọn đàn đang theo dõi.
          </Card>
        )}
      </div>
    );
  }

  const rate = survivalRatePercent(shownFlock);

  return (
    <div className="cine-page space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a
          href="#/flocks"
          className="inline-block text-sm text-primary-text underline-offset-4 hover:underline"
        >
          ← Quay lại danh sách đàn
        </a>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setReloadKey((key) => key + 1)}
          disabled={loading || isDemo}
        >
          <RefreshCw className="size-4" aria-hidden />
          Làm mới
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
        >
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-[22px] font-bold leading-tight tracking-tight text-foreground">
              {shownFlock.code}
            </h1>
            <StatusBadge tone={flockStatusTone(shownFlock.status)}>
              {FLOCK_STATUS_LABELS[shownFlock.status]}
            </StatusBadge>
            <StatusBadge tone={flockStageTone(shownFlock.developmentStage)}>
              {FLOCK_STAGE_LABELS[shownFlock.developmentStage]}
            </StatusBadge>
            {shownFlock.sourceType ? (
              <StatusBadge tone="secondary">
                {FLOCK_SOURCE_LABELS[shownFlock.sourceType]}
              </StatusBadge>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {houseName(shownFlock.houseId)}
            {shownFlock.breedType ? ` · ${shownFlock.breedType}` : ""}
            {isDemo ? " · Đang xem dữ liệu mẫu (mô phỏng)" : ""}
          </p>
        </div>

        {canManage && shownFlock.status === "ACTIVE" ? (
          confirmComplete ? (
            <div className="cine-panel flex flex-wrap items-center gap-2 rounded-md border border-attention/40 bg-attention/10 px-3 py-2 text-xs">
              <span className="font-medium text-foreground">
                Xác nhận xuất chuồng hoàn tất đàn này?
              </span>
              <Button size="sm" onClick={() => void handleComplete()} disabled={completing}>
                {completing ? "Đang xử lý…" : "Xác nhận"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmComplete(false)}
                disabled={completing}
              >
                Huỷ
              </Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setConfirmComplete(true)}>
              <CheckCircle2 className="size-4" aria-hidden />
              Hoàn thành xuất chuồng
            </Button>
          )
        ) : null}
      </div>

      <div className="cine-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Tuổi đàn</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            <CountUpValue key={`${shownFlock.id}-age`} value={shownFlock.ageInDays} unit="ngày" />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Giai đoạn {FLOCK_STAGE_LABELS[shownFlock.developmentStage].toLowerCase()}
          </div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Số con hiện tại</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            <CountUpValue key={`${shownFlock.id}-count`} value={shownFlock.currentCount} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground tabular">
            Ban đầu: {formatNumber(shownFlock.initialCount, "con", 0)}
          </div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Tỷ lệ sống</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            <CountUpValue key={`${shownFlock.id}-rate`} value={rate} decimals={1} unit="%" />
          </div>
          <div className="mt-1 text-xs text-muted-foreground tabular">
            Hao hụt:{" "}
            {formatNumber(Math.max(0, shownFlock.initialCount - shownFlock.currentCount), "con", 0)}
          </div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Ngày nhập chuồng</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            {formatDateOnly(shownFlock.startDate)}
          </div>
          <div className="mt-1 truncate text-xs text-muted-foreground">
            {shownFlock.completedAt
              ? `Xuất chuồng: ${formatDateOnly(shownFlock.completedAt)}`
              : shownFlock.notes || "Đang theo dõi"}
          </div>
        </Card>
      </div>

      <SlidingTabs
        ariaLabel="Chi tiết đàn gà"
        value={tab}
        onChange={setTab}
        items={[
          {
            value: "daily" as const,
            label: `Nhật ký hằng ngày (${shownRecords.length})`,
            icon: CalendarDays,
          },
          {
            value: "events" as const,
            label: `Sự kiện đàn (${shownEvents.length})`,
            icon: ClipboardList,
          },
          { value: "care" as const, label: "Chăm sóc", icon: HeartPulse },
        ]}
      />

      {tab === "care" ? (
        <div key="tab-care" className="cine-panel">
          <FlockCarePanel
            flockId={shownFlock.id}
            isDemo={isDemo}
            canRecord={canRecord}
            flockActive={shownFlock.status === "ACTIVE"}
          />
        </div>
      ) : tab === "daily" ? (
        <section key="tab-daily" className="cine-panel space-y-3" aria-label="Nhật ký hằng ngày">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-foreground">Nhật ký hằng ngày</h3>
            {canRecord && shownFlock.status === "ACTIVE" ? (
              <Button
                size="sm"
                onClick={() => setShowDailyForm((open) => !open)}
                aria-expanded={showDailyForm}
              >
                <Plus className="size-4" aria-hidden />
                Ghi nhật ký
              </Button>
            ) : null}
          </div>

          {showDailyForm ? (
            <Card className="cine-panel p-4">
              <form
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                onSubmit={(event) => void handleAddDaily(event)}
              >
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Ngày ghi *</span>
                  <input
                    required
                    type="date"
                    className={cn(inputClass, "w-full")}
                    value={dailyForm.recordDate}
                    onChange={(event) =>
                      setDailyForm((c) => ({ ...c, recordDate: event.target.value }))
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Khối lượng TB (g)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    className={cn(inputClass, "w-full tabular")}
                    value={dailyForm.averageWeight}
                    onChange={(event) =>
                      setDailyForm((c) => ({ ...c, averageWeight: event.target.value }))
                    }
                    placeholder="350"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Thức ăn (kg)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    className={cn(inputClass, "w-full tabular")}
                    value={dailyForm.feedAmount}
                    onChange={(event) =>
                      setDailyForm((c) => ({ ...c, feedAmount: event.target.value }))
                    }
                    placeholder="75"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Nước uống (lít)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    className={cn(inputClass, "w-full tabular")}
                    value={dailyForm.waterAmount}
                    onChange={(event) =>
                      setDailyForm((c) => ({ ...c, waterAmount: event.target.value }))
                    }
                    placeholder="150"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Số gà chết</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    className={cn(inputClass, "w-full tabular")}
                    value={dailyForm.mortalityCount}
                    onChange={(event) =>
                      setDailyForm((c) => ({ ...c, mortalityCount: event.target.value }))
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Số gà loại</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    className={cn(inputClass, "w-full tabular")}
                    value={dailyForm.cullCount}
                    onChange={(event) =>
                      setDailyForm((c) => ({ ...c, cullCount: event.target.value }))
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
                  <span className="mb-1 block">Ghi chú</span>
                  <input
                    maxLength={2000}
                    className={cn(inputClass, "w-full")}
                    value={dailyForm.notes}
                    onChange={(event) => setDailyForm((c) => ({ ...c, notes: event.target.value }))}
                    placeholder="Quan sát tình trạng đàn trong ngày…"
                  />
                </label>
                <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                  <Button type="submit" size="sm" disabled={savingDaily}>
                    {savingDaily ? "Đang lưu…" : "Lưu nhật ký"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowDailyForm(false)}
                  >
                    Huỷ
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {shownRecords.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chưa có nhật ký hằng ngày cho đàn này. Ghi nhận khối lượng, thức ăn và hao hụt mỗi
              ngày để theo dõi tăng trưởng.
            </Card>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-md border border-border bg-card md:block">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Ngày</th>
                      <th className="px-4 py-3">Tuổi</th>
                      <th className="px-4 py-3">Số con</th>
                      <th className="px-4 py-3">KL TB</th>
                      <th className="px-4 py-3">Thức ăn</th>
                      <th className="px-4 py-3">Nước</th>
                      <th className="px-4 py-3">Chết / Loại</th>
                      <th className="px-4 py-3">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {shownRecords.map((record) => (
                      <tr
                        key={record.id}
                        className="transition-colors duration-150 hover:bg-secondary/40"
                      >
                        <td className="px-4 py-3 font-medium tabular">
                          {formatDateOnly(record.recordDate)}
                        </td>
                        <td className="px-4 py-3 tabular">{record.ageInDays} ngày</td>
                        <td className="px-4 py-3 tabular">
                          {formatNumber(record.currentCount, undefined, 0)}
                        </td>
                        <td className="px-4 py-3 tabular">
                          {formatNumber(record.averageWeight, "g", 0)}
                        </td>
                        <td className="px-4 py-3 tabular">
                          {formatNumber(record.feedAmount, "kg", 1)}
                        </td>
                        <td className="px-4 py-3 tabular">
                          {formatNumber(record.waterAmount, "L", 1)}
                        </td>
                        <td className="px-4 py-3 tabular">
                          {record.mortalityCount} / {record.cullCount}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{record.notes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2 md:hidden">
                {shownRecords.map((record) => (
                  <Card key={record.id} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold tabular">
                        {formatDateOnly(record.recordDate)}
                      </span>
                      <span className="text-xs text-muted-foreground tabular">
                        {record.ageInDays} ngày · {formatNumber(record.currentCount, "con", 0)}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1 text-xs text-muted-foreground tabular">
                      <span>KL TB: {formatNumber(record.averageWeight, "g", 0)}</span>
                      <span>
                        Chết/Loại: {record.mortalityCount}/{record.cullCount}
                      </span>
                      <span>Thức ăn: {formatNumber(record.feedAmount, "kg", 1)}</span>
                      <span>Nước: {formatNumber(record.waterAmount, "L", 1)}</span>
                    </div>
                    {record.notes ? (
                      <p className="mt-2 text-xs text-muted-foreground">{record.notes}</p>
                    ) : null}
                  </Card>
                ))}
              </div>
            </>
          )}
        </section>
      ) : (
        <section key="tab-events" className="cine-panel space-y-3" aria-label="Sự kiện đàn">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-foreground">Sự kiện đàn</h3>
            {canRecord && shownFlock.status === "ACTIVE" ? (
              <Button
                size="sm"
                onClick={() => setShowEventForm((open) => !open)}
                aria-expanded={showEventForm}
              >
                <Plus className="size-4" aria-hidden />
                Ghi sự kiện
              </Button>
            ) : null}
          </div>

          {showEventForm ? (
            <Card className="cine-panel p-4">
              <form
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                onSubmit={(event) => void handleAddEvent(event)}
              >
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Loại sự kiện *</span>
                  <select
                    className={cn(inputClass, "w-full")}
                    value={eventForm.eventType}
                    onChange={(event) =>
                      setEventForm((c) => ({
                        ...c,
                        eventType: event.target.value as FlockEventType,
                      }))
                    }
                  >
                    {EVENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {FLOCK_EVENT_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Số lượng (con) *</span>
                  <input
                    required
                    type="number"
                    min={0}
                    step={1}
                    className={cn(inputClass, "w-full tabular")}
                    value={eventForm.quantity}
                    onChange={(event) =>
                      setEventForm((c) => ({ ...c, quantity: event.target.value }))
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Thời điểm *</span>
                  <input
                    required
                    type="datetime-local"
                    className={cn(inputClass, "w-full")}
                    value={eventForm.occurredAt}
                    onChange={(event) =>
                      setEventForm((c) => ({ ...c, occurredAt: event.target.value }))
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Lý do / mô tả</span>
                  <input
                    maxLength={1000}
                    className={cn(inputClass, "w-full")}
                    value={eventForm.reason}
                    onChange={(event) =>
                      setEventForm((c) => ({ ...c, reason: event.target.value }))
                    }
                    placeholder="Chi tiết sự kiện…"
                  />
                </label>
                <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                  <Button type="submit" size="sm" disabled={savingEvent}>
                    {savingEvent ? "Đang lưu…" : "Lưu sự kiện"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowEventForm(false)}
                  >
                    Huỷ
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {shownEvents.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chưa có sự kiện nào được ghi nhận. Khi phát sinh hao hụt, tiêm vắc-xin hoặc điều trị,
              hãy ghi nhận tại đây để cập nhật số lượng đàn.
            </Card>
          ) : (
            <Reveal className="cine-stagger space-y-2">
              {shownEvents.map((item) => (
                <Card key={item.id} className="cine-interactive p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={flockEventTone(item.eventType)}>
                        {FLOCK_EVENT_TYPE_LABELS[item.eventType]}
                      </StatusBadge>
                      <span className="text-sm font-semibold text-foreground tabular">
                        {formatNumber(item.quantity, "con", 0)}
                      </span>
                      {item.sourceType ? (
                        <StatusBadge tone="secondary">
                          {FLOCK_SOURCE_LABELS[item.sourceType]}
                        </StatusBadge>
                      ) : null}
                    </div>
                    <span className="text-xs text-muted-foreground tabular">
                      {formatDate(item.occurredAt)}
                    </span>
                  </div>
                  {item.reason ? (
                    <p className="mt-2 text-sm text-muted-foreground">{item.reason}</p>
                  ) : null}
                </Card>
              ))}
            </Reveal>
          )}
        </section>
      )}
    </div>
  );
}
