import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowRight, Bird, Plus, RefreshCw } from "lucide-react";
import { api } from "../api/client";
import { DEMO_HOUSE_NAMES } from "../api/devices";
import {
  createFlock,
  DEMO_FLOCK_LIST,
  fetchFlocks,
  filterFlocks,
  survivalRatePercent,
} from "../api/flocks";
import { FLOCK_STAGE_LABELS, FLOCK_STATUS_LABELS, HOUSE_STATUS_LABELS } from "../api/labels";
import type { Flock, FlockStatus, House, PageResponse } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { flockStageTone, flockStatusTone } from "../components/badges";
import { AnimatedProgressBar, CountUpValue } from "../components/MotionPrimitives";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatDateOnly, formatNumber } from "../lib/format";
import { cn } from "../lib/utils";

const STATUS_OPTIONS: FlockStatus[] = ["ACTIVE", "COMPLETED", "CULLED", "DISEASE_OUTBREAK"];

const inputClass =
  "h-9 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

function todayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function FlocksPage() {
  const { isDemo, user, isStaffOnly, canAccessHouse } = useAuth();
  const canWrite =
    isDemo || (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER") ?? false);

  const [flocks, setFlocks] = useState<Flock[]>(isDemo ? DEMO_FLOCK_LIST : []);
  const [houses, setHouses] = useState<House[]>([]);
  const [status, setStatus] = useState<FlockStatus | "">("");
  const [houseId, setHouseId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(isDemo ? "demo" : null);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    houseId: "",
    code: "",
    breedType: "Ross 308",
    startDate: todayDateString(),
    initialCount: "1000",
    notes: "",
  });

  const loading = !isDemo && loadedKey !== String(reloadKey);

  useEffect(() => {
    if (isDemo) {
      return;
    }
    let cancelled = false;
    fetchFlocks({ page: 0, size: 100 })
      .then((list) => {
        if (!cancelled) {
          setFlocks(list);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách đàn gà");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedKey(String(reloadKey));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, reloadKey]);

  useEffect(() => {
    if (isDemo) {
      return;
    }
    let cancelled = false;
    api
      .get<PageResponse<House>>("/houses?page=0&size=100")
      .then((page) => {
        if (!cancelled) {
          setHouses(page.content);
        }
      })
      .catch(() => {
        /* bộ lọc chuồng là phụ; lỗi không chặn danh sách đàn */
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo]);

  const houseOptions = useMemo(() => {
    if (isDemo) {
      return Object.entries(DEMO_HOUSE_NAMES).map(([id, name]) => ({
        id,
        name,
        status: "ACTIVE" as const,
        capacity: 2000,
      }));
    }
    const scoped = isStaffOnly ? houses.filter((h) => canAccessHouse(h.id)) : houses;
    return scoped.map((house) => ({
      id: house.id,
      name: house.name,
      status: house.status,
      capacity: house.capacity,
    }));
  }, [houses, isDemo, isStaffOnly, canAccessHouse]);

  const activeFlockHouseIds = useMemo(
    () => new Set(flocks.filter((f) => f.status === "ACTIVE").map((f) => f.houseId)),
    [flocks],
  );

  const selectedCreateHouse = useMemo(
    () => houseOptions.find((option) => option.id === form.houseId) ?? null,
    [houseOptions, form.houseId],
  );

  const houseName = (id: string) => {
    if (isDemo) {
      return DEMO_HOUSE_NAMES[id] ?? id;
    }
    return houses.find((house) => house.id === id)?.name ?? id;
  };

  const scopedFlocks = useMemo(
    () => (isStaffOnly ? flocks.filter((flock) => canAccessHouse(flock.houseId)) : flocks),
    [flocks, isStaffOnly, canAccessHouse],
  );

  const visible = useMemo(
    () => filterFlocks(scopedFlocks, { status, houseId }),
    [scopedFlocks, status, houseId],
  );

  const summary = useMemo(() => {
    const active = scopedFlocks.filter((flock) => flock.status === "ACTIVE");
    const totalBirds = active.reduce((sum, flock) => sum + flock.currentCount, 0);
    const totalInitial = active.reduce((sum, flock) => sum + flock.initialCount, 0);
    const survival = totalInitial > 0 ? (totalBirds / totalInitial) * 100 : null;
    return { activeCount: active.length, totalBirds, survival };
  }, [scopedFlocks]);

  const toggleCreateForm = () => {
    setShowForm((open) => {
      const next = !open;
      if (next) {
        setError(null);
        const preferred = houseOptions.find(
          (option) => option.status === "ACTIVE" && !activeFlockHouseIds.has(option.id),
        );
        if (preferred) {
          setForm((current) => {
            const parsedCount = Number.parseInt(current.initialCount, 10);
            const safeCount =
              Number.isFinite(parsedCount) && parsedCount >= 1 && parsedCount <= preferred.capacity
                ? current.initialCount
                : String(Math.min(1000, preferred.capacity));
            return {
              ...current,
              houseId: current.houseId || preferred.id,
              initialCount: safeCount,
            };
          });
        }
      }
      return next;
    });
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const targetHouseId = form.houseId.trim();
    if (!targetHouseId) {
      setError("Vui lòng chọn một chuồng đang hoạt động và chưa có đàn đang nuôi.");
      return;
    }
    const targetHouse = houseOptions.find((option) => option.id === targetHouseId);
    if (targetHouse && targetHouse.status !== "ACTIVE") {
      setError(
        `Chuồng ${targetHouse.name} đang ở trạng thái "${HOUSE_STATUS_LABELS[targetHouse.status]}" — chỉ được tạo đàn ở chuồng Đang hoạt động.`,
      );
      return;
    }
    if (activeFlockHouseIds.has(targetHouseId)) {
      setError(
        `Chuồng ${targetHouse?.name ?? targetHouseId} đang có một đàn ở trạng thái Đang nuôi. Hãy xuất chuồng đàn cũ trước khi tạo đàn mới.`,
      );
      return;
    }
    const code = form.code.trim();
    if (!code) {
      setError("Vui lòng nhập mã đàn gà.");
      return;
    }
    const initialCount = Number.parseInt(form.initialCount, 10);
    if (!Number.isFinite(initialCount) || initialCount < 1) {
      setError("Số lượng ban đầu phải lớn hơn hoặc bằng 1.");
      return;
    }
    if (targetHouse && targetHouse.capacity > 0 && initialCount > targetHouse.capacity) {
      setError(
        `Số lượng ban đầu (${initialCount.toLocaleString("vi-VN")}) vượt quá sức chứa chuồng ${targetHouse.name} (${targetHouse.capacity.toLocaleString("vi-VN")} con).`,
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (isDemo) {
        const startMs = new Date(`${form.startDate}T00:00:00`).getTime();
        const ageInDays = Number.isFinite(startMs)
          ? Math.max(0, Math.floor((Date.now() - startMs) / 86_400_000))
          : 1;
        const developmentStage =
          ageInDays <= 14 ? "BROODING" : ageInDays <= 28 ? "GROWING" : "FINISHING";
        const created: Flock = {
          id: `demo-flock-${Date.now()}`,
          houseId: targetHouseId,
          code,
          ...(form.breedType.trim() ? { breedType: form.breedType.trim() } : {}),
          startDate: form.startDate,
          initialCount,
          currentCount: initialCount,
          ageInDays,
          developmentStage,
          status: "ACTIVE",
          sourceType: "SIMULATED",
          ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
        };
        setFlocks((prev) => [created, ...prev]);
        setShowForm(false);
        setForm({
          houseId: "",
          code: "",
          breedType: "Ross 308",
          startDate: todayDateString(),
          initialCount: "1000",
          notes: "",
        });
        return;
      }

      await createFlock({
        houseId: targetHouseId,
        code,
        ...(form.breedType.trim() ? { breedType: form.breedType.trim() } : {}),
        startDate: form.startDate,
        initialCount,
        sourceType: "MANUAL_ENTRY",
        ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
      });
      setShowForm(false);
      setForm({
        houseId: "",
        code: "",
        breedType: "Ross 308",
        startDate: todayDateString(),
        initialCount: "1000",
        notes: "",
      });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tạo được đàn gà mới");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cine-page space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Đàn gà & Lứa nuôi
          </h1>
          <p className="text-sm text-muted-foreground">
            {isDemo
              ? "Đang xem dữ liệu mẫu — theo dõi chu kỳ nuôi 42 ngày, giai đoạn và tỷ lệ sống."
              : `${visible.length} đàn${status || houseId ? " (đã lọc)" : ""} · theo dõi tuổi đàn, chu kỳ 42 ngày và tỷ lệ sống.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading || isDemo}
          >
            <RefreshCw className="size-4" aria-hidden />
            Làm mới
          </Button>
          {canWrite ? (
            <Button size="sm" onClick={toggleCreateForm} aria-expanded={showForm}>
              <Plus className="size-4" aria-hidden />
              Tạo đàn mới
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
        >
          {error}
        </div>
      ) : null}

      <div className="cine-stagger grid gap-3 sm:grid-cols-3">
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Đàn đang nuôi</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            <CountUpValue value={summary.activeCount} />
          </div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Tổng số con hiện tại</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            <CountUpValue value={summary.totalBirds} unit="con" />
          </div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Tỷ lệ sống trung bình</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            <CountUpValue value={summary.survival} decimals={1} unit="%" />
          </div>
        </Card>
      </div>

      <Card className="flex flex-wrap items-end justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-muted-foreground">
            <span className="mb-1 block">Trạng thái</span>
            <select
              className={inputClass}
              value={status}
              onChange={(event) => setStatus(event.target.value as FlockStatus | "")}
            >
              <option value="">Tất cả</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {FLOCK_STATUS_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            <span className="mb-1 block">Chuồng</span>
            <select
              className={inputClass}
              value={houseId}
              onChange={(event) => setHouseId(event.target.value)}
            >
              <option value="">Tất cả</option>
              {houseOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </label>
          {status || houseId ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStatus("");
                setHouseId("");
              }}
            >
              Xoá lọc
            </Button>
          ) : null}
        </div>
        <span className="text-xs text-muted-foreground tabular">
          Hiển thị <strong className="font-semibold text-foreground">{visible.length}</strong> /{" "}
          {scopedFlocks.length} đàn
        </span>
      </Card>

      {showForm ? (
        <Card className="cine-panel p-4">
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            onSubmit={(event) => void handleCreate(event)}
          >
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Chuồng *</span>
              <select
                required
                className={cn(inputClass, "w-full")}
                value={form.houseId}
                onChange={(event) =>
                  setForm((current) => ({ ...current, houseId: event.target.value }))
                }
              >
                <option value="">Chọn chuồng trống đang hoạt động</option>
                {houseOptions.map((option) => {
                  const occupied = activeFlockHouseIds.has(option.id);
                  const inactive = option.status !== "ACTIVE";
                  const suffix = inactive
                    ? ` (${HOUSE_STATUS_LABELS[option.status]})`
                    : occupied
                      ? " (đang có đàn)"
                      : ` (tối đa ${option.capacity.toLocaleString("vi-VN")} con)`;
                  return (
                    <option key={option.id} value={option.id} disabled={inactive || occupied}>
                      {option.name}
                      {suffix}
                    </option>
                  );
                })}
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Mã đàn *</span>
              <input
                required
                maxLength={50}
                className={cn(inputClass, "w-full font-mono")}
                value={form.code}
                onChange={(event) =>
                  setForm((current) => ({ ...current, code: event.target.value }))
                }
                placeholder="DAN-A-202612"
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Giống gà</span>
              <input
                maxLength={100}
                className={cn(inputClass, "w-full")}
                value={form.breedType}
                onChange={(event) =>
                  setForm((current) => ({ ...current, breedType: event.target.value }))
                }
                placeholder="Ross 308 / Cobb 500"
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Ngày nhập chuồng *</span>
              <input
                required
                type="date"
                className={cn(inputClass, "w-full")}
                value={form.startDate}
                onChange={(event) =>
                  setForm((current) => ({ ...current, startDate: event.target.value }))
                }
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">
                Số lượng ban đầu *
                {selectedCreateHouse && selectedCreateHouse.capacity > 0
                  ? ` (tối đa ${selectedCreateHouse.capacity.toLocaleString("vi-VN")})`
                  : ""}
              </span>
              <input
                required
                type="number"
                min={1}
                max={
                  selectedCreateHouse && selectedCreateHouse.capacity > 0
                    ? selectedCreateHouse.capacity
                    : undefined
                }
                step={1}
                className={cn(inputClass, "w-full tabular")}
                value={form.initialCount}
                onChange={(event) =>
                  setForm((current) => ({ ...current, initialCount: event.target.value }))
                }
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Ghi chú</span>
              <input
                maxLength={2000}
                className={cn(inputClass, "w-full")}
                value={form.notes}
                onChange={(event) =>
                  setForm((current) => ({ ...current, notes: event.target.value }))
                }
                placeholder="Nguồn giống, đợt nhập…"
              />
            </label>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Đang lưu…" : "Lưu đàn gà"}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowForm(false)}>
                Huỷ
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Đang tải…
        </div>
      ) : visible.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          {flocks.length === 0
            ? "Chưa có đàn gà nào. Tạo đàn mới cho một chuồng đang hoạt động để theo dõi nhật ký và chăm sóc."
            : "Không có đàn khớp bộ lọc. Thử bỏ lọc trạng thái hoặc chuồng."}
        </Card>
      ) : (
        <div key={`flocks-${status}-${houseId}`}>
          <div className="glass-surface hidden overflow-x-auto rounded-2xl border md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3">Mã đàn</th>
                  <th className="whitespace-nowrap px-4 py-3">Chuồng</th>
                  <th className="whitespace-nowrap px-4 py-3">Giống</th>
                  <th className="whitespace-nowrap px-4 py-3">Tuổi & giai đoạn</th>
                  <th className="whitespace-nowrap px-4 py-3">Số con / Tỷ lệ sống</th>
                  <th className="whitespace-nowrap px-4 py-3">Trạng thái</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="cine-rows divide-y divide-border">
                {visible.map((flock, rowIndex) => {
                  const rate = survivalRatePercent(flock);
                  const pct = Math.min(100, Math.max(4, Math.round((flock.ageInDays / 42) * 100)));
                  const isDone = flock.status === "COMPLETED" || flock.ageInDays >= 42;
                  return (
                    <tr
                      key={flock.id}
                      className="group transition-colors duration-150 hover:bg-secondary/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        <a
                          href={`#/flocks/${flock.id}`}
                          className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-primary-text underline-offset-4 hover:underline"
                        >
                          <Bird className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                          {flock.code}
                        </a>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          Nhập: {formatDateOnly(flock.startDate)}
                        </div>
                      </td>
                      <td className="px-4 py-3">{houseName(flock.houseId)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {flock.breedType ?? "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium tabular">{flock.ageInDays} ngày</span>
                          <StatusBadge tone={flockStageTone(flock.developmentStage)}>
                            {FLOCK_STAGE_LABELS[flock.developmentStage]}
                          </StatusBadge>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <AnimatedProgressBar
                            percent={pct}
                            delayMs={Math.min(rowIndex * 90, 360)}
                            durationMs={980}
                            sheen={isDone}
                            trackClassName="h-1.5 w-28"
                            barClassName={cn(
                              flock.status === "COMPLETED" || flock.developmentStage === "FINISHING"
                                ? "bg-normal"
                                : flock.developmentStage === "BROODING"
                                  ? "bg-primary"
                                  : "bg-cold",
                            )}
                          />
                          <span className="text-[11px] text-muted-foreground tabular">
                            {Math.min(42, flock.ageInDays)}/42N
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular">
                        <div className="font-medium text-foreground">
                          {formatNumber(flock.currentCount, undefined, 0)}{" "}
                          <span className="text-xs font-normal text-muted-foreground">
                            / {formatNumber(flock.initialCount, undefined, 0)}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {rate !== null ? `Sống ${formatNumber(rate, "%", 1)}` : "—"}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge tone={flockStatusTone(flock.status)}>
                          {FLOCK_STATUS_LABELS[flock.status]}
                        </StatusBadge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <a
                          href={`#/flocks/${flock.id}`}
                          className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-primary-text underline-offset-4 hover:underline"
                        >
                          Chi tiết
                          <ArrowRight
                            className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                            aria-hidden
                          />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="cine-stagger space-y-2 md:hidden">
            {visible.map((flock) => {
              const rate = survivalRatePercent(flock);
              return (
                <Card key={flock.id} className="cine-interactive p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <a
                        href={`#/flocks/${flock.id}`}
                        className="font-mono text-sm font-semibold text-primary-text underline-offset-4 hover:underline"
                      >
                        {flock.code}
                      </a>
                      <p className="text-xs text-muted-foreground">
                        {houseName(flock.houseId)} · {flock.breedType ?? "Chưa rõ giống"} ·{" "}
                        {flock.ageInDays} ngày
                      </p>
                    </div>
                    <StatusBadge tone={flockStatusTone(flock.status)}>
                      {FLOCK_STATUS_LABELS[flock.status]}
                    </StatusBadge>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular">
                    <span>
                      {formatNumber(flock.currentCount, undefined, 0)} /{" "}
                      {formatNumber(flock.initialCount, "con", 0)}
                      {rate !== null ? ` (${formatNumber(rate, "%", 1)})` : ""}
                    </span>
                    <StatusBadge tone={flockStageTone(flock.developmentStage)}>
                      {FLOCK_STAGE_LABELS[flock.developmentStage]}
                    </StatusBadge>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
