import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Warehouse,
} from "lucide-react";
import {
  buildDemoHouseDetail,
  createFarm,
  createHouse,
  DEMO_FARMS,
  DEMO_HOUSES,
  fetchFarms,
  fetchHouses,
  fetchHouseThresholds,
  updateFarm,
  updateHouse,
  upsertHouseThresholds,
} from "../api/farms";
import {
  FARM_STATUS_LABELS,
  HOUSE_STATUS_LABELS,
  METRIC_LABELS,
  METRIC_UNITS,
  ORIENTATION_LABELS,
} from "../api/labels";
import type {
  Farm,
  FarmStatus,
  House,
  HouseOrientation,
  HouseStatus,
  HouseThreshold,
  ThresholdMetric,
  UpsertHouseThresholdInput,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { farmStatusTone, houseStatusTone } from "../components/badges";
import { CountUpValue } from "../components/MotionPrimitives";
import { SlidingTabs } from "../components/SlidingTabs";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatNumber } from "../lib/format";
import { cn } from "../lib/utils";

const THRESHOLD_METRICS: ThresholdMetric[] = ["TEMPERATURE", "HUMIDITY", "NH3", "LIGHT_INTENSITY"];

const HOUSE_STATUS_OPTIONS: HouseStatus[] = ["ACTIVE", "EMPTY", "MAINTENANCE", "INACTIVE"];
const FARM_STATUS_OPTIONS: FarmStatus[] = ["ACTIVE", "INACTIVE", "ARCHIVED"];
const ORIENTATION_OPTIONS: HouseOrientation[] = ["EAST_WEST", "NORTH_SOUTH"];

const inputClass =
  "h-9 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground placeholder:text-muted-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

function hasHouseCodeInName(name: string, code: string): boolean {
  const escaped = code.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escaped) return true;
  return new RegExp(`(^|[\\s—–\\-(])${escaped}($|[\\s—–\\-)])`, "i").test(name);
}

interface ThresholdDraftRow {
  metric: ThresholdMetric;
  unit: string;
  minNormal: string;
  maxNormal: string;
  minAttention: string;
  maxAttention: string;
  minCritical: string;
  maxCritical: string;
}

const DEFAULT_THRESHOLDS: Record<ThresholdMetric, Omit<ThresholdDraftRow, "metric">> = {
  TEMPERATURE: {
    unit: "°C",
    minNormal: "24",
    maxNormal: "28",
    minAttention: "22",
    maxAttention: "30",
    minCritical: "18",
    maxCritical: "33",
  },
  HUMIDITY: {
    unit: "%",
    minNormal: "55",
    maxNormal: "72",
    minAttention: "45",
    maxAttention: "80",
    minCritical: "35",
    maxCritical: "90",
  },
  NH3: {
    unit: "ppm",
    minNormal: "0",
    maxNormal: "15",
    minAttention: "0",
    maxAttention: "25",
    minCritical: "0",
    maxCritical: "35",
  },
  LIGHT_INTENSITY: {
    unit: "lux",
    minNormal: "15",
    maxNormal: "35",
    minAttention: "5",
    maxAttention: "60",
    minCritical: "0",
    maxCritical: "90",
  },
  CO2: {
    unit: "ppm",
    minNormal: "400",
    maxNormal: "2000",
    minAttention: "2000",
    maxAttention: "3000",
    minCritical: "3000",
    maxCritical: "4500",
  },
  AIR_QUALITY: {
    unit: "AQI",
    minNormal: "0",
    maxNormal: "50",
    minAttention: "50",
    maxAttention: "100",
    minCritical: "100",
    maxCritical: "200",
  },
};

function toDraftStr(val: string | number | undefined, fallback: string): string {
  if (val === undefined || val === null) return fallback;
  return String(val);
}

function toThresholdDrafts(existing: HouseThreshold[]): ThresholdDraftRow[] {
  return THRESHOLD_METRICS.map((metric) => {
    const found = existing.find((item) => item.metric === metric);
    const fallback = DEFAULT_THRESHOLDS[metric];
    return {
      metric,
      unit: found?.unit?.trim() || METRIC_UNITS[metric] || fallback.unit,
      minNormal: toDraftStr(found?.minNormal, fallback.minNormal),
      maxNormal: toDraftStr(found?.maxNormal, fallback.maxNormal),
      minAttention: toDraftStr(found?.minAttention, fallback.minAttention),
      maxAttention: toDraftStr(found?.maxAttention, fallback.maxAttention),
      minCritical: toDraftStr(found?.minCritical, fallback.minCritical),
      maxCritical: toDraftStr(found?.maxCritical, fallback.maxCritical),
    };
  });
}

function parseNullableNumber(raw: string | number): number | null {
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function FarmsPage({ initialFarmId = null }: { initialFarmId?: string | null }) {
  const { user, isDemo, isStaffOnly, canAccessHouse } = useAuth();
  const canWrite =
    isDemo || (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER") ?? false);

  const [farms, setFarms] = useState<Farm[]>(() =>
    isDemo ? DEMO_FARMS.map((item) => ({ ...item })) : [],
  );
  const [houses, setHouses] = useState<House[]>(() =>
    isDemo ? DEMO_HOUSES.map((item) => ({ ...item })) : [],
  );
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Bộ lọc danh sách chuồng
  const [filterFarmId, setFilterFarmId] = useState<string>(initialFarmId ?? "");
  const [filterStatus, setFilterStatus] = useState<HouseStatus | "">("");
  const [searchText, setSearchText] = useState("");

  // Form Tạo/Sửa Trang trại
  const [farmFormMode, setFarmFormMode] = useState<"closed" | "create" | "edit">("closed");
  const [editingFarmId, setEditingFarmId] = useState<string | null>(null);
  const [savingFarm, setSavingFarm] = useState(false);
  const [farmForm, setFarmForm] = useState({
    code: "",
    name: "",
    address: "",
    status: "ACTIVE" as FarmStatus,
  });

  // Form Tạo/Sửa Chuồng
  const [houseFormMode, setHouseFormMode] = useState<"closed" | "create" | "edit">("closed");
  const [editingHouseId, setEditingHouseId] = useState<string | null>(null);
  const [savingHouse, setSavingHouse] = useState(false);
  const [houseForm, setHouseForm] = useState({
    farmId: "",
    code: "",
    name: "",
    capacity: "2000",
    areaSqm: "1200",
    lengthM: "80",
    widthM: "15",
    heightM: "3.8",
    orientation: "EAST_WEST" as HouseOrientation,
    status: "ACTIVE" as HouseStatus,
  });

  // Ngưỡng cảnh báo theo chuồng
  const [demoThresholdsByHouse, setDemoThresholdsByHouse] = useState<
    Record<string, HouseThreshold[]>
  >(() =>
    Object.fromEntries(
      DEMO_HOUSES.map((house) => [house.id, buildDemoHouseDetail(house.id).thresholds]),
    ),
  );
  const [selectedThresholdHouseId, setSelectedThresholdHouseId] = useState<string>(
    isDemo ? (DEMO_HOUSES[0]?.id ?? "") : "",
  );
  const [thresholdDrafts, setThresholdDrafts] = useState<ThresholdDraftRow[]>(() =>
    isDemo && DEMO_HOUSES[0]
      ? toThresholdDrafts(buildDemoHouseDetail(DEMO_HOUSES[0].id).thresholds)
      : toThresholdDrafts([]),
  );
  const [loadingThresholds, setLoadingThresholds] = useState(false);
  const [savingThresholds, setSavingThresholds] = useState(false);

  const loadThresholdsForHouse = useCallback(
    (houseId: string) => {
      if (!houseId) return;
      if (isDemo) {
        const list = demoThresholdsByHouse[houseId] ?? buildDemoHouseDetail(houseId).thresholds;
        setThresholdDrafts(toThresholdDrafts(list));
        return;
      }
      setLoadingThresholds(true);
      fetchHouseThresholds(houseId)
        .then((list) => {
          setThresholdDrafts(toThresholdDrafts(list));
        })
        .catch(() => {
          setThresholdDrafts(toThresholdDrafts([]));
        })
        .finally(() => {
          setLoadingThresholds(false);
        });
    },
    [demoThresholdsByHouse, isDemo],
  );

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    Promise.all([fetchFarms(0, 100), fetchHouses({ page: 0, size: 100 })])
      .then(([farmList, houseList]) => {
        if (cancelled) return;
        const scopedHouses = isStaffOnly
          ? houseList.filter((item) => canAccessHouse(item.id))
          : houseList;
        setFarms(farmList);
        setHouses(scopedHouses);
        setError(null);
        const firstHouseId = scopedHouses[0]?.id ?? "";
        setSelectedThresholdHouseId((prev) => {
          const valid = scopedHouses.some((item) => item.id === prev) ? prev : firstHouseId;
          if (valid) {
            fetchHouseThresholds(valid)
              .then((th) => {
                if (!cancelled) setThresholdDrafts(toThresholdDrafts(th));
              })
              .catch(() => {
                if (!cancelled) setThresholdDrafts(toThresholdDrafts([]));
              });
          }
          return valid;
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Không tải được dữ liệu trang trại & chuồng",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, reloadKey, isStaffOnly, canAccessHouse]);

  const handleSelectThresholdHouse = (houseId: string) => {
    setSelectedThresholdHouseId(houseId);
    setNotice(null);
    loadThresholdsForHouse(houseId);
  };

  const kpis = useMemo(() => {
    const activeFarms = farms.filter((f) => f.status === "ACTIVE").length;
    const activeHouses = houses.filter((h) => h.status === "ACTIVE").length;
    const totalCapacity = houses.reduce((sum, h) => sum + (h.capacity || 0), 0);
    const totalArea = houses.reduce((sum, h) => {
      const area = Number(h.areaSqm);
      return sum + (Number.isFinite(area) ? area : 0);
    }, 0);
    return { activeFarms, activeHouses, totalHouses: houses.length, totalCapacity, totalArea };
  }, [farms, houses]);

  const visibleHouses = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return houses.filter((house) => {
      if (filterFarmId && house.farmId !== filterFarmId) return false;
      if (filterStatus && house.status !== filterStatus) return false;
      if (q) {
        const hay = `${house.code} ${house.name} ${house.farmName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [houses, filterFarmId, filterStatus, searchText]);

  const openCreateFarm = () => {
    setEditingFarmId(null);
    setFarmForm({ code: "", name: "", address: "", status: "ACTIVE" });
    setFarmFormMode("create");
    setNotice(null);
  };

  const openEditFarm = (farm: Farm) => {
    setEditingFarmId(farm.id);
    setFarmForm({
      code: farm.code,
      name: farm.name,
      address: farm.address ?? "",
      status: farm.status,
    });
    setFarmFormMode("edit");
    setNotice(null);
  };

  const handleSaveFarm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingFarm(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        if (farmFormMode === "edit" && editingFarmId) {
          setFarms((prev) =>
            prev.map((item) =>
              item.id === editingFarmId
                ? {
                    ...item,
                    name: farmForm.name.trim(),
                    ...(farmForm.address.trim() ? { address: farmForm.address.trim() } : {}),
                    status: farmForm.status,
                  }
                : item,
            ),
          );
          setNotice("Đã cập nhật thông tin trang trại (dữ liệu mẫu Demo).");
        } else {
          const created: Farm = {
            id: `demo-farm-${Date.now()}`,
            code: farmForm.code.trim().toUpperCase(),
            name: farmForm.name.trim(),
            ...(farmForm.address.trim() ? { address: farmForm.address.trim() } : {}),
            status: farmForm.status,
          };
          setFarms((prev) => [created, ...prev]);
          setNotice("Đã tạo trang trại mới (dữ liệu mẫu Demo).");
        }
        setFarmFormMode("closed");
        return;
      }

      if (farmFormMode === "edit" && editingFarmId) {
        await updateFarm(editingFarmId, {
          name: farmForm.name.trim(),
          ...(farmForm.address.trim() ? { address: farmForm.address.trim() } : {}),
          status: farmForm.status,
        });
        setNotice("Đã cập nhật thông tin trang trại.");
      } else {
        await createFarm({
          code: farmForm.code.trim(),
          name: farmForm.name.trim(),
          ...(farmForm.address.trim() ? { address: farmForm.address.trim() } : {}),
          status: farmForm.status,
        });
        setNotice("Đã tạo trang trại mới.");
      }
      setFarmFormMode("closed");
      setLoading(true);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được thông tin trang trại");
    } finally {
      setSavingFarm(false);
    }
  };

  const openCreateHouse = () => {
    setEditingHouseId(null);
    setHouseForm({
      farmId: farms[0]?.id ?? "",
      code: "",
      name: "",
      capacity: "2000",
      areaSqm: "1200",
      lengthM: "80",
      widthM: "15",
      heightM: "3.8",
      orientation: "EAST_WEST",
      status: "ACTIVE",
    });
    setHouseFormMode("create");
    setNotice(null);
  };

  const openEditHouse = (house: House) => {
    setEditingHouseId(house.id);
    setHouseForm({
      farmId: house.farmId,
      code: house.code,
      name: house.name,
      capacity: String(house.capacity),
      areaSqm: house.areaSqm !== undefined ? String(house.areaSqm) : "",
      lengthM: house.lengthM !== undefined ? String(house.lengthM) : "",
      widthM: house.widthM !== undefined ? String(house.widthM) : "",
      heightM: house.heightM !== undefined ? String(house.heightM) : "",
      orientation: house.orientation ?? "EAST_WEST",
      status: house.status,
    });
    setHouseFormMode("edit");
    setNotice(null);
  };

  const handleSaveHouse = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const capacity = Number.parseInt(houseForm.capacity, 10);
    if (!Number.isFinite(capacity) || capacity < 1) {
      setError("Sức chứa chuồng phải lớn hơn hoặc bằng 1.");
      return;
    }
    const optNum = (raw: string): number | undefined => {
      const trimmed = raw.trim();
      if (!trimmed) return undefined;
      const n = Number(trimmed);
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };
    const areaSqm = optNum(houseForm.areaSqm);
    const lengthM = optNum(houseForm.lengthM);
    const widthM = optNum(houseForm.widthM);
    const heightM = optNum(houseForm.heightM);

    setSavingHouse(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        const farm = farms.find((f) => f.id === houseForm.farmId) ?? farms[0];
        if (houseFormMode === "edit" && editingHouseId) {
          setHouses((prev) =>
            prev.map((item) =>
              item.id === editingHouseId
                ? {
                    ...item,
                    name: houseForm.name.trim(),
                    capacity,
                    ...(areaSqm !== undefined ? { areaSqm: String(areaSqm) } : {}),
                    ...(lengthM !== undefined ? { lengthM: String(lengthM) } : {}),
                    ...(widthM !== undefined ? { widthM: String(widthM) } : {}),
                    ...(heightM !== undefined ? { heightM: String(heightM) } : {}),
                    orientation: houseForm.orientation,
                    status: houseForm.status,
                  }
                : item,
            ),
          );
          setNotice("Đã cập nhật chuồng nuôi (dữ liệu mẫu Demo).");
        } else {
          const created: House = {
            id: `demo-house-${Date.now()}`,
            farmId: farm?.id ?? "f-1",
            ...(farm?.code ? { farmCode: farm.code } : {}),
            ...(farm?.name ? { farmName: farm.name } : {}),
            code: houseForm.code.trim().toUpperCase(),
            name: houseForm.name.trim(),
            capacity,
            ...(areaSqm !== undefined ? { areaSqm: String(areaSqm) } : {}),
            ...(lengthM !== undefined ? { lengthM: String(lengthM) } : {}),
            ...(widthM !== undefined ? { widthM: String(widthM) } : {}),
            ...(heightM !== undefined ? { heightM: String(heightM) } : {}),
            orientation: houseForm.orientation,
            status: houseForm.status,
          };
          setHouses((prev) => [...prev, created]);
          if (!selectedThresholdHouseId) {
            setSelectedThresholdHouseId(created.id);
          }
          setNotice("Đã thêm chuồng nuôi mới (dữ liệu mẫu Demo).");
        }
        setHouseFormMode("closed");
        return;
      }

      if (houseFormMode === "edit" && editingHouseId) {
        await updateHouse(editingHouseId, {
          name: houseForm.name.trim(),
          capacity,
          ...(areaSqm !== undefined ? { areaSqm } : {}),
          ...(lengthM !== undefined ? { lengthM } : {}),
          ...(widthM !== undefined ? { widthM } : {}),
          ...(heightM !== undefined ? { heightM } : {}),
          orientation: houseForm.orientation,
          status: houseForm.status,
        });
        setNotice("Đã cập nhật thông tin chuồng nuôi.");
      } else {
        const targetFarmId = houseForm.farmId || farms[0]?.id || "";
        if (!targetFarmId) {
          setError("Vui lòng tạo hoặc chọn một trang trại trước khi thêm chuồng nuôi.");
          return;
        }
        await createHouse({
          farmId: targetFarmId,
          code: houseForm.code.trim(),
          name: houseForm.name.trim(),
          capacity,
          ...(areaSqm !== undefined ? { areaSqm } : {}),
          ...(lengthM !== undefined ? { lengthM } : {}),
          ...(widthM !== undefined ? { widthM } : {}),
          ...(heightM !== undefined ? { heightM } : {}),
          orientation: houseForm.orientation,
          status: houseForm.status,
        });
        setNotice("Đã tạo chuồng nuôi mới.");
      }
      setHouseFormMode("closed");
      setLoading(true);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được thông tin chuồng");
    } finally {
      setSavingHouse(false);
    }
  };

  const updateDraftField = (
    metric: ThresholdMetric,
    field: keyof Omit<ThresholdDraftRow, "metric" | "unit">,
    value: string,
  ) => {
    setThresholdDrafts((prev) =>
      prev.map((row) => (row.metric === metric ? { ...row, [field]: value } : row)),
    );
  };

  const handleSaveThresholds = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedThresholdHouseId) return;

    const payload: UpsertHouseThresholdInput[] = thresholdDrafts.map((row) => ({
      metric: row.metric,
      unit: row.unit.trim() || METRIC_UNITS[row.metric] || "unit",
      minNormal: parseNullableNumber(row.minNormal),
      maxNormal: parseNullableNumber(row.maxNormal),
      minAttention: parseNullableNumber(row.minAttention),
      maxAttention: parseNullableNumber(row.maxAttention),
      minCritical: parseNullableNumber(row.minCritical),
      maxCritical: parseNullableNumber(row.maxCritical),
    }));

    for (const item of payload) {
      const bounds: Array<[string, number | null | undefined]> = [
        ["Nguy hiểm thấp", item.minCritical],
        ["Chú ý thấp", item.minAttention],
        ["Bình thường thấp", item.minNormal],
        ["Bình thường cao", item.maxNormal],
        ["Chú ý cao", item.maxAttention],
        ["Nguy hiểm cao", item.maxCritical],
      ];
      let prevLabel: string | null = null;
      let prevValue: number | null = null;
      for (const [label, value] of bounds) {
        if (value === null || value === undefined) continue;
        if (prevValue !== null && value < prevValue) {
          setError(
            `Ngưỡng ${METRIC_LABELS[item.metric]} không hợp lệ: "${label}" (${value}) phải lớn hơn hoặc bằng "${prevLabel}" (${prevValue}).`,
          );
          return;
        }
        prevLabel = label;
        prevValue = value;
      }
    }

    setSavingThresholds(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        const saved: HouseThreshold[] = thresholdDrafts.map((row) => ({
          id: `demo-th-${row.metric}-${selectedThresholdHouseId}`,
          houseId: selectedThresholdHouseId,
          metric: row.metric,
          unit: row.unit,
          minNormal: row.minNormal,
          maxNormal: row.maxNormal,
          minAttention: row.minAttention,
          maxAttention: row.maxAttention,
          minCritical: row.minCritical,
          maxCritical: row.maxCritical,
        }));
        setDemoThresholdsByHouse((prev) => ({
          ...prev,
          [selectedThresholdHouseId]: saved,
        }));
        setNotice("Đã lưu ngưỡng cảnh báo chuồng (dữ liệu mẫu Demo).");
        return;
      }

      const saved = await upsertHouseThresholds(selectedThresholdHouseId, payload);
      setThresholdDrafts(toThresholdDrafts(saved));
      setNotice("Đã lưu cấu hình ngưỡng cảnh báo cho chuồng.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu ngưỡng cảnh báo thất bại");
    } finally {
      setSavingThresholds(false);
    }
  };

  return (
    <div className="cine-page space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Trang trại & Chuồng
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isDemo
              ? "Đang xem dữ liệu mẫu — cho phép thao tác thử thêm/sửa chuồng và ngưỡng cảnh báo."
              : "Quản lý cơ sở hạ tầng trang trại, sức chứa từng chuồng và cấu hình ngưỡng cảnh báo môi trường."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isDemo ? (
            <Button
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => {
                setLoading(true);
                setReloadKey((k) => k + 1);
              }}
            >
              <RefreshCw className={cn("size-4", loading && "animate-spin")} aria-hidden />
              Làm mới
            </Button>
          ) : null}
          {canWrite ? (
            <>
              <Button variant="outline" size="sm" onClick={openCreateFarm}>
                <Building2 className="size-4" aria-hidden />
                Thêm trang trại
              </Button>
              <Button size="sm" onClick={openCreateHouse}>
                <Plus className="size-4" aria-hidden />
                Thêm chuồng mới
              </Button>
            </>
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

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-normal/40 bg-normal/10 px-3 py-2 text-sm text-normal"
        >
          <Check className="size-4 shrink-0" aria-hidden />
          <span>{notice}</span>
        </div>
      ) : null}

      {/* KPI Summary */}
      <div className="cine-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Trang trại hoạt động</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            <CountUpValue value={kpis.activeFarms} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Tổng {farms.length} cơ sở đăng ký
          </div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Chuồng đang vận hành</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            <CountUpValue value={kpis.activeHouses} />{" "}
            <span className="text-sm font-normal text-muted-foreground">
              / {kpis.totalHouses} chuồng
            </span>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {Math.max(0, kpis.totalHouses - kpis.activeHouses)} chuồng trống / bảo trì
          </div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Tổng sức chứa thiết kế</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            <CountUpValue value={kpis.totalCapacity} unit="con" />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Công suất tối đa toàn trại</div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-xs font-semibold text-muted-foreground">Tổng diện tích sàn</div>
          <div className="mt-1 text-2xl font-bold text-foreground tabular">
            <CountUpValue value={kpis.totalArea} unit="m²" />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Chuồng kín điều tiết thông gió</div>
        </Card>
      </div>

      {/* Form Tạo/Sửa Trang trại */}
      {farmFormMode !== "closed" ? (
        <Card className="cine-panel p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              {farmFormMode === "edit" ? "Cập nhật thông tin trang trại" : "Tạo trang trại mới"}
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setFarmFormMode("closed")}>
              Đóng
            </Button>
          </div>
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={(event) => void handleSaveFarm(event)}
          >
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Mã trang trại *</span>
              <input
                required
                disabled={farmFormMode === "edit"}
                className={cn(inputClass, "w-full font-mono disabled:opacity-60")}
                placeholder="FARM-SP01"
                value={farmForm.code}
                onChange={(e) => setFarmForm((c) => ({ ...c, code: e.target.value }))}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Tên trang trại *</span>
              <input
                required
                className={cn(inputClass, "w-full")}
                placeholder="Trang trại Gia cầm Thông minh"
                value={farmForm.name}
                onChange={(e) => setFarmForm((c) => ({ ...c, name: e.target.value }))}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Địa chỉ</span>
              <input
                className={cn(inputClass, "w-full")}
                placeholder="Khu Nông nghiệp Công nghệ cao"
                value={farmForm.address}
                onChange={(e) => setFarmForm((c) => ({ ...c, address: e.target.value }))}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Trạng thái</span>
              <select
                className={cn(inputClass, "w-full")}
                value={farmForm.status}
                onChange={(e) =>
                  setFarmForm((c) => ({ ...c, status: e.target.value as FarmStatus }))
                }
              >
                {FARM_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {FARM_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
              <Button type="submit" size="sm" disabled={savingFarm}>
                {savingFarm ? "Đang lưu…" : "Lưu trang trại"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFarmFormMode("closed")}
              >
                Huỷ
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* Form Tạo/Sửa Chuồng */}
      {houseFormMode !== "closed" ? (
        <Card className="cine-panel p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              {houseFormMode === "edit" ? "Cập nhật thông số chuồng" : "Thêm chuồng nuôi mới"}
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setHouseFormMode("closed")}>
              Đóng
            </Button>
          </div>
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
            onSubmit={(event) => void handleSaveHouse(event)}
          >
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Trang trại *</span>
              <select
                required
                disabled={houseFormMode === "edit"}
                className={cn(inputClass, "w-full disabled:opacity-60")}
                value={houseForm.farmId}
                onChange={(e) => setHouseForm((c) => ({ ...c, farmId: e.target.value }))}
              >
                {farms.map((farm) => (
                  <option key={farm.id} value={farm.id}>
                    {farm.code} — {farm.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Mã chuồng *</span>
              <input
                required
                disabled={houseFormMode === "edit"}
                className={cn(inputClass, "w-full font-mono disabled:opacity-60")}
                placeholder="A"
                value={houseForm.code}
                onChange={(e) => setHouseForm((c) => ({ ...c, code: e.target.value }))}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground lg:col-span-2">
              <span className="mb-1 block">Tên chuồng *</span>
              <input
                required
                className={cn(inputClass, "w-full")}
                placeholder="Chuồng A — Khu Úm"
                value={houseForm.name}
                onChange={(e) => setHouseForm((c) => ({ ...c, name: e.target.value }))}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Sức chứa (con) *</span>
              <input
                required
                type="number"
                min={1}
                step={1}
                className={cn(inputClass, "w-full tabular")}
                value={houseForm.capacity}
                onChange={(e) => setHouseForm((c) => ({ ...c, capacity: e.target.value }))}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Diện tích (m²)</span>
              <input
                type="number"
                min={1}
                step="0.1"
                className={cn(inputClass, "w-full tabular")}
                value={houseForm.areaSqm}
                onChange={(e) => setHouseForm((c) => ({ ...c, areaSqm: e.target.value }))}
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Dài × Rộng × Cao (m)</span>
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="number"
                  min={1}
                  step="0.1"
                  aria-label="Chiều dài (m)"
                  placeholder="Dài"
                  className={cn(inputClass, "w-full px-2 tabular")}
                  value={houseForm.lengthM}
                  onChange={(e) => setHouseForm((c) => ({ ...c, lengthM: e.target.value }))}
                />
                <input
                  type="number"
                  min={1}
                  step="0.1"
                  aria-label="Chiều rộng (m)"
                  placeholder="Rộng"
                  className={cn(inputClass, "w-full px-2 tabular")}
                  value={houseForm.widthM}
                  onChange={(e) => setHouseForm((c) => ({ ...c, widthM: e.target.value }))}
                />
                <input
                  type="number"
                  min={1}
                  step="0.1"
                  aria-label="Chiều cao (m)"
                  placeholder="Cao"
                  className={cn(inputClass, "w-full px-2 tabular")}
                  value={houseForm.heightM}
                  onChange={(e) => setHouseForm((c) => ({ ...c, heightM: e.target.value }))}
                />
              </div>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Hướng chuồng</span>
              <select
                className={cn(inputClass, "w-full")}
                value={houseForm.orientation}
                onChange={(e) =>
                  setHouseForm((c) => ({ ...c, orientation: e.target.value as HouseOrientation }))
                }
              >
                {ORIENTATION_OPTIONS.map((or) => (
                  <option key={or} value={or}>
                    {ORIENTATION_LABELS[or]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Trạng thái</span>
              <select
                className={cn(inputClass, "w-full")}
                value={houseForm.status}
                onChange={(e) =>
                  setHouseForm((c) => ({ ...c, status: e.target.value as HouseStatus }))
                }
              >
                {HOUSE_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {HOUSE_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end gap-2">
              <Button type="submit" size="sm" disabled={savingHouse}>
                {savingHouse ? "Đang lưu…" : "Lưu chuồng"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setHouseFormMode("closed")}
              >
                Huỷ
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Đang tải danh sách trang trại và chuồng…
        </div>
      ) : (
        <>
          {/* Danh sách Trang trại */}
          <section className="space-y-3" aria-label="Danh sách trang trại">
            <h2 className="text-base font-semibold text-foreground">Cơ sở Trang trại</h2>
            {farms.length === 0 ? (
              <Card className="p-6 text-center text-sm text-muted-foreground">
                Chưa có trang trại nào. Hãy thêm trang trại đầu tiên để bắt đầu khai báo chuồng.
              </Card>
            ) : (
              <div className={cn("grid gap-3", farms.length > 1 && "md:grid-cols-2")}>
                {farms.map((farm) => {
                  const houseCount = houses.filter((h) => h.farmId === farm.id).length;
                  return (
                    <Card
                      key={farm.id}
                      className="cine-interactive flex items-start justify-between gap-3 p-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-primary-text">
                            {farm.code}
                          </span>
                          <span className="font-semibold text-foreground">{farm.name}</span>
                          <StatusBadge tone={farmStatusTone(farm.status)}>
                            {FARM_STATUS_LABELS[farm.status]}
                          </StatusBadge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {farm.address ?? "Chưa cập nhật địa chỉ"} · {houseCount} chuồng trực thuộc
                        </p>
                      </div>
                      {canWrite ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditFarm(farm)}
                          aria-label={`Sửa ${farm.name}`}
                        >
                          <Pencil className="size-3.5" aria-hidden />
                          Sửa
                        </Button>
                      ) : null}
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Danh sách Chuồng nuôi */}
          <section className="space-y-3" aria-label="Danh sách chuồng nuôi">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">Danh sách Chuồng nuôi</h2>
              <div className="flex flex-wrap items-center gap-2">
                <label className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground"
                    aria-hidden
                  />
                  <input
                    aria-label="Tìm mã hoặc tên chuồng"
                    placeholder="Tìm chuồng…"
                    className={cn(inputClass, "w-44 pl-8")}
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Lọc theo trang trại"
                  className={inputClass}
                  value={filterFarmId}
                  onChange={(e) => setFilterFarmId(e.target.value)}
                >
                  <option value="">Mọi trang trại</option>
                  {farms.map((farm) => (
                    <option key={farm.id} value={farm.id}>
                      {farm.code} — {farm.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Lọc theo trạng thái chuồng"
                  className={inputClass}
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as HouseStatus | "")}
                >
                  <option value="">Mọi trạng thái</option>
                  {HOUSE_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {HOUSE_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {visibleHouses.length === 0 ? (
              <Card className="p-8 text-center text-sm text-muted-foreground">
                Không có chuồng nào khớp bộ lọc hiện tại.
              </Card>
            ) : (
              <Card className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border/70 bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3">Chuồng</th>
                      <th className="whitespace-nowrap px-4 py-3">Trang trại</th>
                      <th className="whitespace-nowrap px-4 py-3">Sức chứa</th>
                      <th className="whitespace-nowrap px-4 py-3">Kích thước & Diện tích</th>
                      <th className="whitespace-nowrap px-4 py-3">Hướng</th>
                      <th className="whitespace-nowrap px-4 py-3">Trạng thái</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="cine-rows divide-y divide-border/70">
                    {visibleHouses.map((house) => (
                      <tr
                        key={house.id}
                        className="group transition-colors duration-150 hover:bg-secondary/40"
                      >
                        <td className="whitespace-nowrap px-4 py-3">
                          <a
                            href={`#/houses/${house.id}`}
                            className="inline-flex items-center gap-2 font-semibold text-primary-text underline-offset-4 hover:underline"
                          >
                            <Warehouse className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                            <span>{house.name}</span>
                            {!hasHouseCodeInName(house.name, house.code) ? (
                              <span className="font-mono text-xs text-muted-foreground">
                                ({house.code})
                              </span>
                            ) : null}
                          </a>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {house.farmName ?? house.farmCode ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium tabular">
                          {formatNumber(house.capacity, "con", 0)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground tabular">
                          {house.areaSqm ? `${formatNumber(house.areaSqm, "m²", 0)}` : "—"}
                          {house.lengthM && house.widthM
                            ? ` (${house.lengthM}×${house.widthM}${house.heightM ? `×${house.heightM}` : ""}m)`
                            : ""}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {house.orientation ? ORIENTATION_LABELS[house.orientation] : "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusBadge tone={houseStatusTone(house.status)}>
                            {HOUSE_STATUS_LABELS[house.status]}
                          </StatusBadge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2.5">
                            {canWrite ? (
                              <button
                                type="button"
                                onClick={() => openEditHouse(house)}
                                className="whitespace-nowrap text-xs font-medium text-muted-foreground hover:text-foreground"
                              >
                                Sửa
                              </button>
                            ) : null}
                            <a
                              href={`#/houses/${house.id}`}
                              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-primary-text underline-offset-4 hover:underline"
                            >
                              Chi tiết
                              <ArrowRight
                                className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                                aria-hidden
                              />
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </section>

          {/* Cấu hình Ngưỡng Cảnh báo theo Chuồng */}
          {houses.length > 0 ? (
            <section className="space-y-3" aria-label="Cấu hình ngưỡng cảnh báo theo chuồng">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-4 text-primary-text" aria-hidden />
                  <h2 className="text-base font-semibold text-foreground">
                    Cấu hình Ngưỡng Cảnh báo Môi trường
                  </h2>
                </div>
                {houses.length <= 6 ? (
                  <SlidingTabs
                    role="group"
                    ariaLabel="Chọn chuồng cấu hình ngưỡng"
                    size="sm"
                    value={selectedThresholdHouseId}
                    onChange={handleSelectThresholdHouse}
                    items={houses.map((house) => ({
                      value: house.id,
                      label: `Chuồng ${house.code}`,
                    }))}
                  />
                ) : (
                  <select
                    aria-label="Chọn chuồng cấu hình ngưỡng"
                    className={inputClass}
                    value={selectedThresholdHouseId}
                    onChange={(e) => handleSelectThresholdHouse(e.target.value)}
                  >
                    {houses.map((house) => (
                      <option key={house.id} value={house.id}>
                        {hasHouseCodeInName(house.name, house.code)
                          ? house.name
                          : `${house.name} (${house.code})`}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <Card className="p-4">
                {loadingThresholds ? (
                  <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                    <Spinner />
                    Đang tải ngưỡng cảnh báo của chuồng…
                  </div>
                ) : (
                  <form
                    className="space-y-4"
                    onSubmit={(event) => void handleSaveThresholds(event)}
                  >
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="border-b border-border/70 text-left text-xs font-semibold text-muted-foreground">
                          <tr>
                            <th className="pb-2.5 pr-3">Chỉ số cảm biến</th>
                            <th className="pb-2.5 px-2 text-normal">Bình thường (Min – Max)</th>
                            <th className="pb-2.5 px-2 text-attention">Chú ý (Min – Max)</th>
                            <th className="pb-2.5 pl-2 text-critical">Nguy hiểm (Min – Max)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {thresholdDrafts.map((row) => (
                            <tr key={row.metric}>
                              <td className="py-3 pr-3 font-medium text-foreground">
                                <div>{METRIC_LABELS[row.metric]}</div>
                                <div className="text-xs text-muted-foreground">
                                  Đơn vị: {row.unit}
                                </div>
                              </td>
                              <td className="px-2 py-3">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    step="any"
                                    disabled={!canWrite}
                                    aria-label={`${METRIC_LABELS[row.metric]} bình thường tối thiểu`}
                                    className={cn(inputClass, "w-20 px-2 tabular")}
                                    value={row.minNormal}
                                    onChange={(e) =>
                                      updateDraftField(row.metric, "minNormal", e.target.value)
                                    }
                                  />
                                  <span className="text-muted-foreground">–</span>
                                  <input
                                    type="number"
                                    step="any"
                                    disabled={!canWrite}
                                    aria-label={`${METRIC_LABELS[row.metric]} bình thường tối đa`}
                                    className={cn(inputClass, "w-20 px-2 tabular")}
                                    value={row.maxNormal}
                                    onChange={(e) =>
                                      updateDraftField(row.metric, "maxNormal", e.target.value)
                                    }
                                  />
                                </div>
                              </td>
                              <td className="px-2 py-3">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    step="any"
                                    disabled={!canWrite}
                                    aria-label={`${METRIC_LABELS[row.metric]} chú ý tối thiểu`}
                                    className={cn(inputClass, "w-20 px-2 tabular")}
                                    value={row.minAttention}
                                    onChange={(e) =>
                                      updateDraftField(row.metric, "minAttention", e.target.value)
                                    }
                                  />
                                  <span className="text-muted-foreground">–</span>
                                  <input
                                    type="number"
                                    step="any"
                                    disabled={!canWrite}
                                    aria-label={`${METRIC_LABELS[row.metric]} chú ý tối đa`}
                                    className={cn(inputClass, "w-20 px-2 tabular")}
                                    value={row.maxAttention}
                                    onChange={(e) =>
                                      updateDraftField(row.metric, "maxAttention", e.target.value)
                                    }
                                  />
                                </div>
                              </td>
                              <td className="py-3 pl-2">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    step="any"
                                    disabled={!canWrite}
                                    aria-label={`${METRIC_LABELS[row.metric]} nguy hiểm tối thiểu`}
                                    className={cn(inputClass, "w-20 px-2 tabular")}
                                    value={row.minCritical}
                                    onChange={(e) =>
                                      updateDraftField(row.metric, "minCritical", e.target.value)
                                    }
                                  />
                                  <span className="text-muted-foreground">–</span>
                                  <input
                                    type="number"
                                    step="any"
                                    disabled={!canWrite}
                                    aria-label={`${METRIC_LABELS[row.metric]} nguy hiểm tối đa`}
                                    className={cn(inputClass, "w-20 px-2 tabular")}
                                    value={row.maxCritical}
                                    onChange={(e) =>
                                      updateDraftField(row.metric, "maxCritical", e.target.value)
                                    }
                                  />
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                      <p className="text-xs text-muted-foreground">
                        Ngưỡng này được Backend dùng để sinh cảnh báo tự động khi telemetry IoT vượt
                        vùng an toàn.
                      </p>
                      {canWrite ? (
                        <Button
                          type="submit"
                          size="sm"
                          disabled={savingThresholds || !selectedThresholdHouseId}
                        >
                          {savingThresholds ? "Đang lưu…" : "Lưu cấu hình ngưỡng"}
                        </Button>
                      ) : null}
                    </div>
                  </form>
                )}
              </Card>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
