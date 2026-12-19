import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarCheck, Check, Droplets, Plus, Syringe, Wheat } from "lucide-react";
import {
  addFeedRecord,
  addVaccination,
  addWaterRecord,
  completeCareSchedule,
  createCareSchedule,
  DEMO_CARE_RECORDS,
  DEMO_CARE_SCHEDULES,
  DEMO_FEED_RECORDS,
  DEMO_FEED_TYPES,
  DEMO_VACCINATIONS,
  DEMO_WATER_RECORDS,
  fetchCareRecords,
  fetchCareSchedules,
  fetchFeedRecords,
  fetchFeedTypes,
  fetchVaccinations,
  fetchWaterRecords,
  sumAmounts,
} from "../api/care";
import {
  CARE_FREQUENCY_LABELS,
  CARE_RESULT_LABELS,
  CARE_SCHEDULE_STATUS_LABELS,
  CARE_TYPE_LABELS,
  VACCINATION_ROUTE_LABELS,
  VACCINE_TYPE_LABELS,
} from "../api/labels";
import type {
  CareFrequency,
  CareRecord,
  CareSchedule,
  CareType,
  FeedRecord,
  FeedType,
  Vaccination,
  VaccinationRoute,
  VaccineType,
  WaterRecord,
} from "../api/types";
import { careResultTone, careScheduleStatusTone } from "./badges";
import { CountUpValue } from "./MotionPrimitives";
import { SlidingTabs } from "./SlidingTabs";
import { StatusBadge } from "./StatusBadge";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Spinner } from "./ui/spinner";
import { formatDate, formatDateOnly, formatNumber } from "../lib/format";
import { cn } from "../lib/utils";

type CareSection = "feed" | "water" | "schedule" | "vaccination";

const CARE_TYPES: CareType[] = [
  "FEEDING",
  "WATERING",
  "CLEANING",
  "DISINFECTION",
  "VACCINATION",
  "INSPECTION",
  "WEIGHING",
  "OTHER",
];

const FREQUENCIES: CareFrequency[] = ["ONCE", "DAILY", "WEEKLY", "CUSTOM"];
const VACCINE_TYPES: VaccineType[] = ["LIVE", "INACTIVATED", "RECOMBINANT"];
const VACCINATION_ROUTES: VaccinationRoute[] = ["DRINKING_WATER", "SPRAY", "INJECTION", "EYE_DROP"];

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

interface FlockCarePanelProps {
  flockId: string;
  isDemo: boolean;
  canRecord: boolean;
  flockActive: boolean;
}

export function FlockCarePanel({ flockId, isDemo, canRecord, flockActive }: FlockCarePanelProps) {
  const [section, setSection] = useState<CareSection>("feed");
  const [feedTypes, setFeedTypes] = useState<FeedType[]>(isDemo ? DEMO_FEED_TYPES : []);
  const [feedRecords, setFeedRecords] = useState<FeedRecord[]>(
    isDemo ? (DEMO_FEED_RECORDS[flockId] ?? []) : [],
  );
  const [waterRecords, setWaterRecords] = useState<WaterRecord[]>(
    isDemo ? (DEMO_WATER_RECORDS[flockId] ?? []) : [],
  );
  const [schedules, setSchedules] = useState<CareSchedule[]>(
    isDemo ? (DEMO_CARE_SCHEDULES[flockId] ?? []) : [],
  );
  const [careRecords, setCareRecords] = useState<CareRecord[]>(
    isDemo ? (DEMO_CARE_RECORDS[flockId] ?? []) : [],
  );
  const [vaccinations, setVaccinations] = useState<Vaccination[]>(
    isDemo ? (DEMO_VACCINATIONS[flockId] ?? []) : [],
  );

  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(isDemo ? `demo|${flockId}` : null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);

  const [showFeedForm, setShowFeedForm] = useState(false);
  const [feedForm, setFeedForm] = useState({
    recordDate: todayDateString(),
    feedTypeId: "",
    amount: "",
    unit: "kg",
    notes: "",
  });

  const [showWaterForm, setShowWaterForm] = useState(false);
  const [waterForm, setWaterForm] = useState({
    recordDate: todayDateString(),
    amount: "",
    unit: "L",
    notes: "",
  });

  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    title: "",
    type: "CLEANING" as CareType,
    scheduledAt: nowDatetimeLocal(),
    frequency: "ONCE" as CareFrequency,
    description: "",
  });

  const [showVaccineForm, setShowVaccineForm] = useState(false);
  const [vaccineForm, setVaccineForm] = useState({
    vaccineName: "",
    vaccineType: "LIVE" as VaccineType,
    route: "DRINKING_WATER" as VaccinationRoute,
    dosage: "",
    manufacturer: "",
    batchNumber: "",
    administeredAt: nowDatetimeLocal(),
    notes: "",
  });

  const queryKey = `${flockId}|${reloadKey}`;
  const loading = !isDemo && loadedKey !== queryKey;
  const allowCreate = canRecord && flockActive;

  useEffect(() => {
    if (isDemo) {
      return;
    }
    let cancelled = false;
    Promise.all([
      fetchFeedTypes(true).catch(() => [] as FeedType[]),
      fetchFeedRecords(flockId),
      fetchWaterRecords(flockId),
      fetchCareSchedules(flockId),
      fetchCareRecords(flockId),
      fetchVaccinations(flockId),
    ])
      .then(([types, feeds, waters, scheds, recs, vacs]) => {
        if (!cancelled) {
          setFeedTypes(types);
          setFeedRecords(feeds);
          setWaterRecords(waters);
          setSchedules(scheds);
          setCareRecords(recs);
          setVaccinations(vacs);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được dữ liệu chăm sóc đàn");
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

  const shownFeedTypes = isDemo ? DEMO_FEED_TYPES : feedTypes;
  const shownFeeds = feedRecords;
  const shownWaters = waterRecords;
  const shownSchedules = schedules;
  const shownCareRecords = careRecords;
  const shownVaccinations = vaccinations;

  const summary = useMemo(() => {
    const totalFeed = sumAmounts(shownFeeds);
    const totalWater = sumAmounts(shownWaters);
    const pendingSchedules = shownSchedules.filter(
      (item) =>
        item.status === "PENDING" || item.status === "IN_PROGRESS" || item.status === "OVERDUE",
    ).length;
    const overdueCount = shownSchedules.filter((item) => item.status === "OVERDUE").length;
    return {
      totalFeed,
      totalWater,
      pendingSchedules,
      overdueCount,
      vaccineCount: shownVaccinations.length,
    };
  }, [shownFeeds, shownWaters, shownSchedules, shownVaccinations]);

  const handleAddFeed = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(feedForm.amount);
    if (!Number.isFinite(amount) || amount < 0.001) {
      setError("Lượng thức ăn phải lớn hơn hoặc bằng 0,001.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (isDemo) {
        const feedType = shownFeedTypes.find((item) => item.id === feedForm.feedTypeId);
        const created: FeedRecord = {
          id: `demo-feed-${Date.now()}`,
          flockId,
          recordDate: feedForm.recordDate,
          ...(feedType ? { feedTypeId: feedType.id, feedTypeName: feedType.name } : {}),
          amount: String(amount),
          unit: feedForm.unit.trim() || "kg",
          sourceType: "SIMULATED",
          ...(feedForm.notes.trim() ? { notes: feedForm.notes.trim() } : {}),
        };
        setFeedRecords((prev) => [created, ...prev]);
        setShowFeedForm(false);
        setFeedForm({
          recordDate: todayDateString(),
          feedTypeId: "",
          amount: "",
          unit: "kg",
          notes: "",
        });
        return;
      }
      await addFeedRecord(flockId, {
        recordDate: feedForm.recordDate,
        amount,
        unit: feedForm.unit.trim() || "kg",
        ...(feedForm.feedTypeId ? { feedTypeId: feedForm.feedTypeId } : {}),
        sourceType: "MANUAL_ENTRY",
        ...(feedForm.notes.trim() ? { notes: feedForm.notes.trim() } : {}),
      });
      setShowFeedForm(false);
      setFeedForm({
        recordDate: todayDateString(),
        feedTypeId: "",
        amount: "",
        unit: "kg",
        notes: "",
      });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được bản ghi thức ăn");
    } finally {
      setSaving(false);
    }
  };

  const handleAddWater = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(waterForm.amount);
    if (!Number.isFinite(amount) || amount < 0.001) {
      setError("Lượng nước uống phải lớn hơn hoặc bằng 0,001.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (isDemo) {
        const created: WaterRecord = {
          id: `demo-water-${Date.now()}`,
          flockId,
          recordDate: waterForm.recordDate,
          amount: String(amount),
          unit: waterForm.unit.trim() || "L",
          sourceType: "SIMULATED",
          ...(waterForm.notes.trim() ? { notes: waterForm.notes.trim() } : {}),
        };
        setWaterRecords((prev) => [created, ...prev]);
        setShowWaterForm(false);
        setWaterForm({ recordDate: todayDateString(), amount: "", unit: "L", notes: "" });
        return;
      }
      await addWaterRecord(flockId, {
        recordDate: waterForm.recordDate,
        amount,
        unit: waterForm.unit.trim() || "L",
        sourceType: "MANUAL_ENTRY",
        ...(waterForm.notes.trim() ? { notes: waterForm.notes.trim() } : {}),
      });
      setShowWaterForm(false);
      setWaterForm({ recordDate: todayDateString(), amount: "", unit: "L", notes: "" });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được bản ghi nước uống");
    } finally {
      setSaving(false);
    }
  };

  const handleAddSchedule = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = scheduleForm.title.trim();
    const scheduledDate = new Date(scheduleForm.scheduledAt);
    if (!title) {
      setError("Vui lòng nhập tiêu đề lịch chăm sóc.");
      return;
    }
    if (Number.isNaN(scheduledDate.getTime())) {
      setError("Thời gian dự kiến không hợp lệ.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (isDemo) {
        const created: CareSchedule = {
          id: `demo-sched-${Date.now()}`,
          flockId,
          title,
          type: scheduleForm.type,
          scheduledAt: scheduledDate.toISOString(),
          frequency: scheduleForm.frequency,
          status: "PENDING",
          sourceType: "SIMULATED",
          ...(scheduleForm.description.trim()
            ? { description: scheduleForm.description.trim() }
            : {}),
        };
        setSchedules((prev) => [created, ...prev]);
        setShowScheduleForm(false);
        setScheduleForm({
          title: "",
          type: "CLEANING",
          scheduledAt: nowDatetimeLocal(),
          frequency: "ONCE",
          description: "",
        });
        return;
      }
      await createCareSchedule(flockId, {
        title,
        type: scheduleForm.type,
        scheduledAt: scheduledDate.toISOString(),
        frequency: scheduleForm.frequency,
        ...(scheduleForm.description.trim()
          ? { description: scheduleForm.description.trim() }
          : {}),
        sourceType: "MANUAL_ENTRY",
      });
      setShowScheduleForm(false);
      setScheduleForm({
        title: "",
        type: "CLEANING",
        scheduledAt: nowDatetimeLocal(),
        frequency: "ONCE",
        description: "",
      });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tạo được lịch chăm sóc");
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteSchedule = async (scheduleId: string) => {
    setCompletingId(scheduleId);
    setError(null);
    try {
      if (isDemo) {
        const nowIso = new Date().toISOString();
        setSchedules((prev) =>
          prev.map((item) => (item.id === scheduleId ? { ...item, status: "COMPLETED" } : item)),
        );
        setCareRecords((prev) => [
          {
            id: `demo-cr-${Date.now()}`,
            scheduleId,
            flockId,
            completedAt: nowIso,
            result: "SUCCESS",
            note: "Hoàn thành trong chế độ Demo",
          },
          ...prev,
        ]);
        return;
      }
      await completeCareSchedule(scheduleId, {
        completedAt: new Date().toISOString(),
        result: "SUCCESS",
      });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được trạng thái lịch chăm sóc");
    } finally {
      setCompletingId(null);
    }
  };

  const handleAddVaccination = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const vaccineName = vaccineForm.vaccineName.trim();
    const adminDate = new Date(vaccineForm.administeredAt);
    if (!vaccineName) {
      setError("Vui lòng nhập tên vắc-xin.");
      return;
    }
    if (Number.isNaN(adminDate.getTime())) {
      setError("Thời điểm tiêm phòng không hợp lệ.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (isDemo) {
        const created: Vaccination = {
          id: `demo-vac-${Date.now()}`,
          flockId,
          vaccineName,
          vaccineType: vaccineForm.vaccineType,
          route: vaccineForm.route,
          administeredAt: adminDate.toISOString(),
          ...(vaccineForm.dosage.trim() ? { dosage: vaccineForm.dosage.trim() } : {}),
          ...(vaccineForm.manufacturer.trim()
            ? { manufacturer: vaccineForm.manufacturer.trim() }
            : {}),
          ...(vaccineForm.batchNumber.trim()
            ? { batchNumber: vaccineForm.batchNumber.trim() }
            : {}),
          ...(vaccineForm.notes.trim() ? { notes: vaccineForm.notes.trim() } : {}),
          sourceType: "SIMULATED",
        };
        setVaccinations((prev) => [created, ...prev]);
        setShowVaccineForm(false);
        setVaccineForm({
          vaccineName: "",
          vaccineType: "LIVE",
          route: "DRINKING_WATER",
          dosage: "",
          manufacturer: "",
          batchNumber: "",
          administeredAt: nowDatetimeLocal(),
          notes: "",
        });
        return;
      }
      await addVaccination(flockId, {
        vaccineName,
        vaccineType: vaccineForm.vaccineType,
        route: vaccineForm.route,
        administeredAt: adminDate.toISOString(),
        ...(vaccineForm.dosage.trim() ? { dosage: vaccineForm.dosage.trim() } : {}),
        ...(vaccineForm.manufacturer.trim()
          ? { manufacturer: vaccineForm.manufacturer.trim() }
          : {}),
        ...(vaccineForm.batchNumber.trim() ? { batchNumber: vaccineForm.batchNumber.trim() } : {}),
        ...(vaccineForm.notes.trim() ? { notes: vaccineForm.notes.trim() } : {}),
        sourceType: "MANUAL_ENTRY",
      });
      setShowVaccineForm(false);
      setVaccineForm({
        vaccineName: "",
        vaccineType: "LIVE",
        route: "DRINKING_WATER",
        dosage: "",
        manufacturer: "",
        batchNumber: "",
        administeredAt: nowDatetimeLocal(),
        notes: "",
      });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được lịch sử tiêm phòng");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner />
        Đang tải dữ liệu chăm sóc…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
        >
          {error}
        </div>
      ) : null}

      <div className="cine-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Tổng thức ăn đã ghi</div>
          <div className="mt-1 text-xl font-bold text-foreground tabular">
            <CountUpValue value={summary.totalFeed} decimals={1} unit="kg" />
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">{shownFeeds.length} lượt ghi</div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Tổng nước uống đã ghi</div>
          <div className="mt-1 text-xl font-bold text-foreground tabular">
            <CountUpValue value={summary.totalWater} decimals={1} unit="L" />
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">{shownWaters.length} lượt ghi</div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Lịch chăm sóc cần làm</div>
          <div className="mt-1 text-xl font-bold text-foreground tabular">
            <CountUpValue value={summary.pendingSchedules} />
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {summary.overdueCount > 0
              ? `${summary.overdueCount} lịch quá hạn`
              : "Không có lịch quá hạn"}
          </div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Mũi vắc-xin đã dùng</div>
          <div className="mt-1 text-xl font-bold text-foreground tabular">
            <CountUpValue value={summary.vaccineCount} />
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {shownVaccinations[0]?.vaccineName ?? "Chưa có ghi nhận"}
          </div>
        </Card>
      </div>

      <SlidingTabs
        ariaLabel="Nhóm chăm sóc đàn"
        shape="rounded"
        value={section}
        onChange={setSection}
        items={[
          { value: "feed" as const, label: `Thức ăn (${shownFeeds.length})`, icon: Wheat },
          { value: "water" as const, label: `Nước uống (${shownWaters.length})`, icon: Droplets },
          {
            value: "schedule" as const,
            label: `Lịch chăm sóc (${shownSchedules.length})`,
            icon: CalendarCheck,
          },
          {
            value: "vaccination" as const,
            label: `Tiêm phòng (${shownVaccinations.length})`,
            icon: Syringe,
          },
        ]}
      />

      {section === "feed" ? (
        <section key="care-feed" className="cine-panel space-y-3" aria-label="Ghi nhận thức ăn">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-foreground">Lịch sử cấp thức ăn</h3>
            {allowCreate ? (
              <Button
                size="sm"
                onClick={() => setShowFeedForm((open) => !open)}
                aria-expanded={showFeedForm}
              >
                <Plus className="size-4" aria-hidden />
                Ghi nhận thức ăn
              </Button>
            ) : null}
          </div>

          {showFeedForm ? (
            <Card className="cine-panel p-4">
              <form
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                onSubmit={(e) => void handleAddFeed(e)}
              >
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Ngày ghi *</span>
                  <input
                    required
                    type="date"
                    className={cn(inputClass, "w-full")}
                    value={feedForm.recordDate}
                    onChange={(e) => setFeedForm((c) => ({ ...c, recordDate: e.target.value }))}
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Loại cám</span>
                  <select
                    className={cn(inputClass, "w-full")}
                    value={feedForm.feedTypeId}
                    onChange={(e) => setFeedForm((c) => ({ ...c, feedTypeId: e.target.value }))}
                  >
                    <option value="">Chưa chọn loại cám</option>
                    {shownFeedTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Khối lượng (kg) *</span>
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    className={cn(inputClass, "w-full tabular")}
                    value={feedForm.amount}
                    onChange={(e) => setFeedForm((c) => ({ ...c, amount: e.target.value }))}
                    placeholder="72.5"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Ghi chú</span>
                  <input
                    maxLength={2000}
                    className={cn(inputClass, "w-full")}
                    value={feedForm.notes}
                    onChange={(e) => setFeedForm((c) => ({ ...c, notes: e.target.value }))}
                    placeholder="Số bữa, tình trạng ăn…"
                  />
                </label>
                <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? "Đang lưu…" : "Lưu"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowFeedForm(false)}
                  >
                    Huỷ
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {shownFeeds.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chưa có bản ghi thức ăn nào. Ghi nhận lượng cám cấp mỗi ngày để theo dõi tiêu thụ và
              hệ số FCR.
            </Card>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border bg-card">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Ngày</th>
                    <th className="px-4 py-3">Loại thức ăn</th>
                    <th className="px-4 py-3">Lượng</th>
                    <th className="px-4 py-3">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {shownFeeds.map((record) => (
                    <tr
                      key={record.id}
                      className="transition-colors duration-150 hover:bg-secondary/40"
                    >
                      <td className="px-4 py-3 font-medium tabular">
                        {formatDateOnly(record.recordDate)}
                      </td>
                      <td className="px-4 py-3">{record.feedTypeName ?? "—"}</td>
                      <td className="px-4 py-3 font-medium tabular">
                        {formatNumber(record.amount, record.unit ?? "kg", 1)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{record.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {section === "water" ? (
        <section key="care-water" className="cine-panel space-y-3" aria-label="Ghi nhận nước uống">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-foreground">Lịch sử nước uống</h3>
            {allowCreate ? (
              <Button
                size="sm"
                onClick={() => setShowWaterForm((open) => !open)}
                aria-expanded={showWaterForm}
              >
                <Plus className="size-4" aria-hidden />
                Ghi nhận nước uống
              </Button>
            ) : null}
          </div>

          {showWaterForm ? (
            <Card className="cine-panel p-4">
              <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => void handleAddWater(e)}>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Ngày ghi *</span>
                  <input
                    required
                    type="date"
                    className={cn(inputClass, "w-full")}
                    value={waterForm.recordDate}
                    onChange={(e) => setWaterForm((c) => ({ ...c, recordDate: e.target.value }))}
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Lượng nước (lít) *</span>
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    className={cn(inputClass, "w-full tabular")}
                    value={waterForm.amount}
                    onChange={(e) => setWaterForm((c) => ({ ...c, amount: e.target.value }))}
                    placeholder="150"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Ghi chú</span>
                  <input
                    maxLength={2000}
                    className={cn(inputClass, "w-full")}
                    value={waterForm.notes}
                    onChange={(e) => setWaterForm((c) => ({ ...c, notes: e.target.value }))}
                    placeholder="Pha điện giải, vitamin…"
                  />
                </label>
                <div className="flex gap-2 sm:col-span-3">
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? "Đang lưu…" : "Lưu"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowWaterForm(false)}
                  >
                    Huỷ
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {shownWaters.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chưa có bản ghi nước uống. Theo dõi lượng nước giúp phát hiện sớm stress nhiệt hoặc
              bất thường sức khoẻ.
            </Card>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border bg-card">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Ngày</th>
                    <th className="px-4 py-3">Lượng nước</th>
                    <th className="px-4 py-3">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {shownWaters.map((record) => (
                    <tr
                      key={record.id}
                      className="transition-colors duration-150 hover:bg-secondary/40"
                    >
                      <td className="px-4 py-3 font-medium tabular">
                        {formatDateOnly(record.recordDate)}
                      </td>
                      <td className="px-4 py-3 font-medium tabular">
                        {formatNumber(record.amount, record.unit ?? "L", 1)}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{record.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {section === "schedule" ? (
        <section key="care-schedule" className="cine-panel space-y-4" aria-label="Lịch chăm sóc">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-foreground">Lịch chăm sóc</h3>
            {allowCreate ? (
              <Button
                size="sm"
                onClick={() => setShowScheduleForm((open) => !open)}
                aria-expanded={showScheduleForm}
              >
                <Plus className="size-4" aria-hidden />
                Tạo lịch chăm sóc
              </Button>
            ) : null}
          </div>

          {showScheduleForm ? (
            <Card className="cine-panel p-4">
              <form
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                onSubmit={(e) => void handleAddSchedule(e)}
              >
                <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
                  <span className="mb-1 block">Tên công việc *</span>
                  <input
                    required
                    maxLength={255}
                    className={cn(inputClass, "w-full")}
                    value={scheduleForm.title}
                    onChange={(e) => setScheduleForm((c) => ({ ...c, title: e.target.value }))}
                    placeholder="Đảo trấu đệm lót, vệ sinh máng uống…"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Loại việc</span>
                  <select
                    className={cn(inputClass, "w-full")}
                    value={scheduleForm.type}
                    onChange={(e) =>
                      setScheduleForm((c) => ({ ...c, type: e.target.value as CareType }))
                    }
                  >
                    {CARE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {CARE_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Tần suất</span>
                  <select
                    className={cn(inputClass, "w-full")}
                    value={scheduleForm.frequency}
                    onChange={(e) =>
                      setScheduleForm((c) => ({ ...c, frequency: e.target.value as CareFrequency }))
                    }
                  >
                    {FREQUENCIES.map((freq) => (
                      <option key={freq} value={freq}>
                        {CARE_FREQUENCY_LABELS[freq]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Thời điểm dự kiến *</span>
                  <input
                    required
                    type="datetime-local"
                    className={cn(inputClass, "w-full")}
                    value={scheduleForm.scheduledAt}
                    onChange={(e) =>
                      setScheduleForm((c) => ({ ...c, scheduledAt: e.target.value }))
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground sm:col-span-3">
                  <span className="mb-1 block">Mô tả</span>
                  <input
                    maxLength={2000}
                    className={cn(inputClass, "w-full")}
                    value={scheduleForm.description}
                    onChange={(e) =>
                      setScheduleForm((c) => ({ ...c, description: e.target.value }))
                    }
                    placeholder="Hướng dẫn thực hiện…"
                  />
                </label>
                <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? "Đang lưu…" : "Lưu lịch"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowScheduleForm(false)}
                  >
                    Huỷ
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {shownSchedules.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chưa có lịch chăm sóc. Lập lịch vệ sinh, cân mẫu hoặc sát trùng định kỳ để nhắc nhân
              viên đúng hạn.
            </Card>
          ) : (
            <div className="cine-stagger space-y-2">
              {shownSchedules.map((schedule) => {
                const canComplete =
                  allowCreate &&
                  (schedule.status === "PENDING" ||
                    schedule.status === "IN_PROGRESS" ||
                    schedule.status === "OVERDUE");
                return (
                  <Card key={schedule.id} className="cine-interactive p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">{schedule.title}</span>
                          <StatusBadge tone={careScheduleStatusTone(schedule.status)}>
                            {CARE_SCHEDULE_STATUS_LABELS[schedule.status]}
                          </StatusBadge>
                          <StatusBadge tone="secondary">
                            {CARE_TYPE_LABELS[schedule.type]}
                          </StatusBadge>
                        </div>
                        <p className="text-xs text-muted-foreground tabular">
                          Dự kiến: {formatDate(schedule.scheduledAt)}
                          {schedule.frequency
                            ? ` · ${CARE_FREQUENCY_LABELS[schedule.frequency]}`
                            : ""}
                        </p>
                        {schedule.description ? (
                          <p className="text-sm text-muted-foreground">{schedule.description}</p>
                        ) : null}
                      </div>
                      {canComplete ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={completingId === schedule.id}
                          onClick={() => void handleCompleteSchedule(schedule.id)}
                        >
                          <Check className="size-4" aria-hidden />
                          {completingId === schedule.id ? "Đang lưu…" : "Hoàn thành"}
                        </Button>
                      ) : null}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {shownCareRecords.length > 0 ? (
            <div className="space-y-2 pt-2">
              <h4 className="text-sm font-semibold text-muted-foreground">
                Lịch sử hoàn thành gần đây
              </h4>
              {shownCareRecords.map((record) => (
                <Card
                  key={record.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={careResultTone(record.result)}>
                      {CARE_RESULT_LABELS[record.result]}
                    </StatusBadge>
                    <span className="text-muted-foreground">
                      {record.note || "Đã hoàn thành công việc chăm sóc."}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground tabular">
                    {formatDate(record.completedAt)}
                  </span>
                </Card>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {section === "vaccination" ? (
        <section key="care-vaccination" className="cine-panel space-y-3" aria-label="Tiêm phòng">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-foreground">Lịch sử tiêm phòng</h3>
            {allowCreate ? (
              <Button
                size="sm"
                onClick={() => setShowVaccineForm((open) => !open)}
                aria-expanded={showVaccineForm}
              >
                <Plus className="size-4" aria-hidden />
                Ghi nhận tiêm phòng
              </Button>
            ) : null}
          </div>

          {showVaccineForm ? (
            <Card className="cine-panel p-4">
              <form
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                onSubmit={(e) => void handleAddVaccination(e)}
              >
                <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
                  <span className="mb-1 block">Tên vắc-xin *</span>
                  <input
                    required
                    maxLength={255}
                    className={cn(inputClass, "w-full")}
                    value={vaccineForm.vaccineName}
                    onChange={(e) => setVaccineForm((c) => ({ ...c, vaccineName: e.target.value }))}
                    placeholder="Gumboro, ND-IB Lasota…"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Loại vắc-xin</span>
                  <select
                    className={cn(inputClass, "w-full")}
                    value={vaccineForm.vaccineType}
                    onChange={(e) =>
                      setVaccineForm((c) => ({ ...c, vaccineType: e.target.value as VaccineType }))
                    }
                  >
                    {VACCINE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {VACCINE_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Đường dùng</span>
                  <select
                    className={cn(inputClass, "w-full")}
                    value={vaccineForm.route}
                    onChange={(e) =>
                      setVaccineForm((c) => ({ ...c, route: e.target.value as VaccinationRoute }))
                    }
                  >
                    {VACCINATION_ROUTES.map((route) => (
                      <option key={route} value={route}>
                        {VACCINATION_ROUTE_LABELS[route]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Thời điểm thực hiện *</span>
                  <input
                    required
                    type="datetime-local"
                    className={cn(inputClass, "w-full")}
                    value={vaccineForm.administeredAt}
                    onChange={(e) =>
                      setVaccineForm((c) => ({ ...c, administeredAt: e.target.value }))
                    }
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Liều lượng</span>
                  <input
                    maxLength={100}
                    className={cn(inputClass, "w-full")}
                    value={vaccineForm.dosage}
                    onChange={(e) => setVaccineForm((c) => ({ ...c, dosage: e.target.value }))}
                    placeholder="1 giọt / con"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Hãng sản xuất</span>
                  <input
                    maxLength={255}
                    className={cn(inputClass, "w-full")}
                    value={vaccineForm.manufacturer}
                    onChange={(e) =>
                      setVaccineForm((c) => ({ ...c, manufacturer: e.target.value }))
                    }
                    placeholder="Navetco, Hanvet…"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Số lô</span>
                  <input
                    maxLength={100}
                    className={cn(inputClass, "w-full font-mono")}
                    value={vaccineForm.batchNumber}
                    onChange={(e) => setVaccineForm((c) => ({ ...c, batchNumber: e.target.value }))}
                    placeholder="GB-2612A"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground sm:col-span-2 lg:col-span-4">
                  <span className="mb-1 block">Ghi chú phản ứng sau tiêm</span>
                  <input
                    maxLength={2000}
                    className={cn(inputClass, "w-full")}
                    value={vaccineForm.notes}
                    onChange={(e) => setVaccineForm((c) => ({ ...c, notes: e.target.value }))}
                    placeholder="Tình trạng đàn sau khi dùng vắc-xin…"
                  />
                </label>
                <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? "Đang lưu…" : "Lưu"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowVaccineForm(false)}
                  >
                    Huỷ
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {shownVaccinations.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chưa có lịch sử tiêm phòng cho đàn này. Ghi nhận đầy đủ vắc-xin và số lô để truy xuất
              khi cần.
            </Card>
          ) : (
            <div className="cine-stagger space-y-2">
              {shownVaccinations.map((vac) => (
                <Card key={vac.id} className="cine-interactive p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{vac.vaccineName}</span>
                      {vac.vaccineType ? (
                        <StatusBadge tone="normal">
                          {VACCINE_TYPE_LABELS[vac.vaccineType]}
                        </StatusBadge>
                      ) : null}
                      {vac.route ? (
                        <StatusBadge tone="cold">{VACCINATION_ROUTE_LABELS[vac.route]}</StatusBadge>
                      ) : null}
                    </div>
                    <span className="text-xs text-muted-foreground tabular">
                      {formatDate(vac.administeredAt)}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {vac.dosage ? <span>Liều: {vac.dosage}</span> : null}
                    {vac.manufacturer ? <span>Hãng: {vac.manufacturer}</span> : null}
                    {vac.batchNumber ? (
                      <span className="font-mono">Lô: {vac.batchNumber}</span>
                    ) : null}
                  </div>
                  {vac.notes ? (
                    <p className="mt-2 text-sm text-muted-foreground">{vac.notes}</p>
                  ) : null}
                </Card>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
