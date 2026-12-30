import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  HeartPulse,
  Pencil,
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
  updateFlock,
} from "../api/flocks";
import { buildSmoothPath } from "../lib/chart";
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
  FlockStatus,
  House,
  PageResponse,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { flockEventTone, flockStageTone, flockStatusTone } from "../components/badges";
import { FlockCarePanel } from "../components/FlockCarePanel";
import {
  AnimatedProgressBar,
  CountUpValue,
  Reveal,
  TimelineAccentBar,
} from "../components/MotionPrimitives";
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
  "h-9 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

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
  const { isDemo, user, isStaffOnly, canAccessHouse } = useAuth();
  const canManage =
    isDemo || (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER") ?? false);
  const hasRecordRole =
    isDemo ||
    (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER" || role === "STAFF") ??
      false);

  const demoFlock = useMemo(
    () => DEMO_FLOCK_LIST.find((item) => item.id === flockId) ?? DEMO_FLOCK_LIST[0] ?? null,
    [flockId],
  );

  const [tab, setTab] = useState<FlockDetailTab>("daily");
  const [flock, setFlock] = useState<Flock | null>(isDemo ? demoFlock : null);
  const [demoFlockPatch, setDemoFlockPatch] = useState<Partial<Flock> | null>(null);
  const [demoAddedRecords, setDemoAddedRecords] = useState<FlockDailyRecord[]>([]);
  const [demoAddedEvents, setDemoAddedEvents] = useState<FlockEvent[]>([]);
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
  const [notice, setNotice] = useState<string | null>(null);

  const [showEditForm, setShowEditForm] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    breedType: "",
    status: "ACTIVE" as FlockStatus,
    notes: "",
  });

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

  const shownFlock = isDemo ? (demoFlock ? { ...demoFlock, ...demoFlockPatch } : null) : flock;
  const allowedHouse = shownFlock ? canAccessHouse(shownFlock.houseId) : true;
  const canRecord = hasRecordRole && allowedHouse;
  const shownRecords = isDemo
    ? [
        ...demoAddedRecords,
        ...(DEMO_DAILY_RECORDS[flockId] ?? DEMO_DAILY_RECORDS[demoFlock?.id ?? ""] ?? []),
      ]
    : dailyRecords;
  const shownEvents = isDemo
    ? [
        ...demoAddedEvents,
        ...(DEMO_FLOCK_EVENTS[flockId] ?? DEMO_FLOCK_EVENTS[demoFlock?.id ?? ""] ?? []),
      ]
    : events;

  const houseName = (id?: string) => {
    if (!id) {
      return "—";
    }
    if (isDemo) {
      return DEMO_HOUSE_NAMES[id] ?? id;
    }
    return houses.find((house) => house.id === id)?.name ?? id;
  };

  const openEditFlock = () => {
    if (!shownFlock) return;
    setEditForm({
      breedType: shownFlock.breedType ?? "",
      status: shownFlock.status,
      notes: shownFlock.notes ?? "",
    });
    setShowEditForm(true);
    setNotice(null);
  };

  const handleSaveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!shownFlock) return;
    setSavingEdit(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        setDemoFlockPatch((prev) => ({
          ...prev,
          ...(editForm.breedType.trim() ? { breedType: editForm.breedType.trim() } : {}),
          status: editForm.status,
          ...(editForm.notes.trim() ? { notes: editForm.notes.trim() } : {}),
        }));
        setShowEditForm(false);
        setNotice("Đã cập nhật thông tin đàn (dữ liệu mẫu Demo).");
        return;
      }
      const updated = await updateFlock(shownFlock.id, {
        ...(editForm.breedType.trim() ? { breedType: editForm.breedType.trim() } : {}),
        status: editForm.status,
        ...(editForm.notes.trim() ? { notes: editForm.notes.trim() } : {}),
      });
      setFlock(updated);
      setShowEditForm(false);
      setNotice("Đã cập nhật thông tin đàn gà.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được thông tin đàn");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleComplete = async () => {
    if (!shownFlock) {
      return;
    }
    setCompleting(true);
    setError(null);
    try {
      if (isDemo) {
        setDemoFlockPatch((prev) => ({
          ...prev,
          status: "COMPLETED",
          completedAt: new Date().toISOString(),
        }));
        setConfirmComplete(false);
        setNotice("Đã xuất chuồng hoàn tất đàn (dữ liệu mẫu Demo).");
        return;
      }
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
      if (isDemo && shownFlock) {
        const lost = (mortality ? Math.trunc(mortality) : 0) + (cull ? Math.trunc(cull) : 0);
        const nextCount = Math.max(0, shownFlock.currentCount - lost);
        const created: FlockDailyRecord = {
          id: `demo-dr-${Date.now()}`,
          flockId: shownFlock.id,
          recordDate: dailyForm.recordDate,
          ageInDays: shownFlock.ageInDays,
          currentCount: nextCount,
          ...(avgWeight !== undefined ? { averageWeight: String(avgWeight) } : {}),
          ...(feed !== undefined ? { feedAmount: String(feed) } : {}),
          ...(water !== undefined ? { waterAmount: String(water) } : {}),
          mortalityCount: mortality !== undefined ? Math.trunc(mortality) : 0,
          cullCount: cull !== undefined ? Math.trunc(cull) : 0,
          sourceType: "SIMULATED",
          ...(dailyForm.notes.trim() ? { notes: dailyForm.notes.trim() } : {}),
        };
        setDemoAddedRecords((prev) => [created, ...prev]);
        if (lost > 0) {
          setDemoFlockPatch((prev) => ({ ...prev, currentCount: nextCount }));
        }
        setShowDailyForm(false);
        setNotice("Đã lưu nhật ký ngày (dữ liệu mẫu Demo).");
        return;
      }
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
      if (isDemo && shownFlock) {
        const created: FlockEvent = {
          id: `demo-ev-${Date.now()}`,
          flockId: shownFlock.id,
          eventType: eventForm.eventType,
          quantity,
          occurredAt,
          ...(eventForm.reason.trim() ? { reason: eventForm.reason.trim() } : {}),
          sourceType: "SIMULATED",
          performedBy: "demo",
        };
        setDemoAddedEvents((prev) => [created, ...prev]);
        setShowEventForm(false);
        setNotice("Đã ghi nhận sự kiện đàn (dữ liệu mẫu Demo).");
        return;
      }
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

      {isStaffOnly && !allowedHouse ? (
        <div
          role="alert"
          className="rounded-md border border-critical/40 bg-critical/10 px-4 py-3 text-sm text-critical"
        >
          Đàn gà này thuộc chuồng ngoài phạm vi phân công của bạn — các thao tác ghi nhận đã được
          khóa.
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
        >
          {error}
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-normal/40 bg-normal/10 px-3 py-2 text-sm text-normal"
        >
          <Check className="size-4 shrink-0" aria-hidden />
          <span>{notice}</span>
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

        <div className="flex flex-wrap items-center gap-2">
          {canManage ? (
            <Button variant="outline" size="sm" onClick={openEditFlock}>
              <Pencil className="size-3.5" aria-hidden />
              Sửa thông tin
            </Button>
          ) : null}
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
      </div>

      {showEditForm ? (
        <Card className="cine-panel p-4">
          <form
            className="grid gap-3 sm:grid-cols-3"
            onSubmit={(event) => void handleSaveEdit(event)}
          >
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Giống gà</span>
              <input
                maxLength={100}
                className={cn(inputClass, "w-full")}
                value={editForm.breedType}
                onChange={(e) => setEditForm((c) => ({ ...c, breedType: e.target.value }))}
                placeholder="Ross 308 / Cobb 500"
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Trạng thái đàn</span>
              <select
                className={cn(inputClass, "w-full")}
                value={editForm.status}
                onChange={(e) =>
                  setEditForm((c) => ({ ...c, status: e.target.value as FlockStatus }))
                }
              >
                {(["ACTIVE", "COMPLETED", "CULLED", "DISEASE_OUTBREAK"] as FlockStatus[]).map(
                  (st) => (
                    <option key={st} value={st}>
                      {FLOCK_STATUS_LABELS[st]}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Ghi chú</span>
              <input
                maxLength={2000}
                className={cn(inputClass, "w-full")}
                value={editForm.notes}
                onChange={(e) => setEditForm((c) => ({ ...c, notes: e.target.value }))}
                placeholder="Cập nhật tình trạng lứa nuôi…"
              />
            </label>
            <div className="flex gap-2 sm:col-span-3">
              <Button type="submit" size="sm" disabled={savingEdit}>
                {savingEdit ? "Đang lưu…" : "Lưu thay đổi"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowEditForm(false)}
              >
                Huỷ
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <FlockLifecycleCard ageInDays={shownFlock.ageInDays} status={shownFlock.status} />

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
          <div className="mt-1 line-clamp-2 text-xs leading-snug text-muted-foreground">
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
              <FlockGrowthCharts records={shownRecords} />
              <div className="glass-surface hidden overflow-x-auto rounded-2xl border md:block">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3">Ngày</th>
                      <th className="whitespace-nowrap px-4 py-3">Tuổi</th>
                      <th className="whitespace-nowrap px-4 py-3">Số con</th>
                      <th className="whitespace-nowrap px-4 py-3">KL TB</th>
                      <th className="whitespace-nowrap px-4 py-3">Thức ăn</th>
                      <th className="whitespace-nowrap px-4 py-3">Nước</th>
                      <th className="whitespace-nowrap px-4 py-3">Chết / Loại</th>
                      <th className="px-4 py-3">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {shownRecords.map((record) => (
                      <tr
                        key={record.id}
                        className="transition-colors duration-150 hover:bg-secondary/40"
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-medium tabular">
                          {formatDateOnly(record.recordDate)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular">
                          {record.ageInDays} ngày
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular">
                          {formatNumber(record.currentCount, undefined, 0)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular">
                          {formatNumber(record.averageWeight, "g", 0)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular">
                          {formatNumber(record.feedAmount, "kg", 1)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular">
                          {formatNumber(record.waterAmount, "L", 1)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular">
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

const LIFECYCLE_STEPS: Array<{ label: string; range: string; startDay: number; endDay: number }> = [
  { label: "Nhập đàn", range: "Ngày 1", startDay: 0, endDay: 1 },
  { label: "Úm gà con", range: "Ngày 1–14", startDay: 1, endDay: 14 },
  { label: "Tiêm phòng", range: "Ngày 7–21", startDay: 7, endDay: 21 },
  { label: "Sinh trưởng", range: "Ngày 15–28", startDay: 15, endDay: 28 },
  { label: "Vỗ béo", range: "Ngày 29–38", startDay: 29, endDay: 38 },
  { label: "Xuất chuồng", range: "Ngày 39–42", startDay: 39, endDay: 42 },
];

function FlockLifecycleCard({ ageInDays, status }: { ageInDays: number; status: FlockStatus }) {
  const pct =
    status === "COMPLETED" ? 100 : Math.min(100, Math.max(3, Math.round((ageInDays / 42) * 100)));

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold text-foreground">
          Tiến trình chu kỳ nuôi (Chuẩn gà thịt 42 ngày)
        </div>
        <span className="text-xs font-medium text-muted-foreground tabular">
          Ngày {ageInDays} / 42 ({pct}%)
        </span>
      </div>
      <AnimatedProgressBar
        percent={pct}
        durationMs={1150}
        sheen
        trackClassName="mt-2.5 h-2 w-full"
        barClassName={status === "COMPLETED" ? "bg-normal" : "bg-primary"}
      />
      <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {LIFECYCLE_STEPS.map((step, stepIdx) => {
          const done = status === "COMPLETED" || ageInDays > step.endDay;
          const current =
            status !== "COMPLETED" && ageInDays >= step.startDay && ageInDays <= step.endDay;
          return (
            <li
              key={step.label}
              className={cn(
                "relative overflow-hidden rounded-xl border px-2.5 py-2 text-xs transition-colors duration-300",
                current
                  ? "border-primary/35 bg-primary/12 text-foreground"
                  : done
                    ? "border-normal/30 bg-normal/10 text-foreground"
                    : "border-border/80 bg-secondary/75 text-muted-foreground",
              )}
            >
              <TimelineAccentBar
                filled={current || done}
                delayMs={stepIdx * 100}
                barClassName={current ? "bg-primary" : "bg-normal"}
              />
              <div className="flex items-center gap-1.5 font-semibold">
                {current ? (
                  <span
                    aria-hidden
                    className="timeline-due-dot h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                  />
                ) : null}
                <span>{step.label}</span>
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">{step.range}</div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function FlockGrowthCharts({ records }: { records: FlockDailyRecord[] }) {
  const ordered = useMemo(
    () => [...records].sort((a, b) => a.recordDate.localeCompare(b.recordDate)),
    [records],
  );
  const weightSeries = ordered
    .map((r) => ({ label: `${r.ageInDays}N`, value: Number(r.averageWeight) }))
    .filter((pt) => Number.isFinite(pt.value) && pt.value > 0);
  const feedSeries = ordered
    .map((r) => ({ label: `${r.ageInDays}N`, value: Number(r.feedAmount) }))
    .filter((pt) => Number.isFinite(pt.value) && pt.value > 0);

  if (weightSeries.length < 2 && feedSeries.length < 2) {
    return null;
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {weightSeries.length >= 2 ? (
        <MiniMetricCurve
          title="Đường cong khối lượng trung bình"
          unit="g/con"
          stroke="var(--primary)"
          points={weightSeries}
        />
      ) : null}
      {feedSeries.length >= 2 ? (
        <MiniMetricCurve
          title="Lượng thức ăn tiêu thụ theo ngày"
          unit="kg/ngày"
          stroke="var(--normal)"
          points={feedSeries}
        />
      ) : null}
    </div>
  );
}

function MiniMetricCurve({
  title,
  unit,
  stroke,
  points,
}: {
  title: string;
  unit: string;
  stroke: string;
  points: Array<{ label: string; value: number }>;
}) {
  const width = 360;
  const height = 132;
  const padX = 22;
  const padTop = 16;
  const padBottom = 24;
  const baseline = height - padBottom;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(1, maxVal - minVal);
  const coords = points.map((pt, idx) => ({
    x: padX + (idx / Math.max(1, points.length - 1)) * (width - padX * 2),
    y: padTop + ((maxVal - pt.value) / span) * (baseline - padTop),
  }));
  const path = buildSmoothPath(coords);
  const latest = points[points.length - 1]!;

  return (
    <Card className="p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">{title}</span>
        <span className="font-mono text-sm font-bold text-foreground tabular">
          {formatNumber(latest.value)} {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-2 block h-32 w-full select-none"
        role="img"
        aria-label={`${title}: mới nhất ${latest.value} ${unit}`}
      >
        <line
          x1={padX}
          x2={width - padX}
          y1={baseline}
          y2={baseline}
          stroke="var(--border)"
          strokeWidth={1}
        />
        <path
          d={path}
          fill="none"
          stroke={stroke}
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((pt, idx) => (
          <g key={`${points[idx]?.label}-${idx}`}>
            <circle cx={pt.x} cy={pt.y} r={3} fill={stroke} />
            {idx === 0 || idx === coords.length - 1 || coords.length <= 5 ? (
              <text
                x={pt.x}
                y={height - 6}
                textAnchor="middle"
                fontSize={10}
                fill="var(--muted-foreground)"
              >
                {points[idx]?.label}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
    </Card>
  );
}
