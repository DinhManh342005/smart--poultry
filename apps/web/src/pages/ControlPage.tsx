import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  Cpu,
  Fan,
  Pencil,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { api } from "../api/client";
import {
  acceptRecommendation,
  createControlPolicy,
  DEMO_CONTROL_MODES,
  DEMO_CONTROL_POLICIES,
  fetchControlMode,
  fetchControlPolicies,
  fetchHouseRecommendations,
  getDemoRecommendations,
  mutateDemoRecommendation,
  RECOMMENDATIONS_CHANGED_EVENT,
  recommendationStatus,
  recommendationSummary,
  rejectRecommendation,
  updateControlMode,
  updateControlPolicy,
  type RecommendationStatus,
} from "../api/control";
import {
  DEMO_DEVICES,
  DEMO_HOUSE_NAMES,
  fetchDeviceCommands,
  fetchDevices,
  isControllableDevice,
  sendDeviceCommand,
} from "../api/devices";
import {
  COMMAND_SOURCE_LABELS,
  COMMAND_STATUS_LABELS,
  COMMAND_TYPE_LABELS,
  CONTROL_TRIGGER_LABELS,
  DEVICE_STATUS_LABELS,
  DEVICE_TYPE_LABELS,
} from "../api/labels";
import type {
  CommandType,
  ControlDecision,
  ControlMode,
  ControlModeType,
  ControlPolicy,
  Device,
  DeviceCommandDetail,
  House,
  PageResponse,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { commandStatusTone, controlModeTone, deviceStatusTone } from "../components/badges";
import { AnimatedProgressBar, SmoothNumber } from "../components/MotionPrimitives";
import { SlidingTabs } from "../components/SlidingTabs";
import { StatusBadge, type BadgeTone } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatDate, formatRelative } from "../lib/format";
import { useMotionPreference } from "../lib/motion";
import { useAutoRefresh } from "../lib/useAutoRefresh";
import { cn } from "../lib/utils";

const selectClass =
  "h-9 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

const REC_STATUS_LABELS: Record<RecommendationStatus, string> = {
  PENDING_APPROVAL: "Chờ duyệt",
  ACCEPTED: "Đã chấp nhận",
  REJECTED: "Đã từ chối",
  EXPIRED: "Hết hạn",
  UNKNOWN: "Đã ghi nhận",
};

const REC_STATUS_TONES: Record<RecommendationStatus, BadgeTone> = {
  PENDING_APPROVAL: "attention",
  ACCEPTED: "normal",
  REJECTED: "secondary",
  EXPIRED: "secondary",
  UNKNOWN: "cold",
};

let localSeq = 0;
function makeClientUid(prefix: string): string {
  localSeq += 1;
  return `${prefix}-${new Date().toISOString()}-${localSeq}`;
}

function readNumField(raw: unknown, fallback: number): string {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return String(raw);
  }
  if (typeof raw === "string" && raw.trim()) {
    return raw.trim();
  }
  return String(fallback);
}

const POLICY_PARAM_META: Record<string, { label: string; unit?: string }> = {
  deadbandTempC: { label: "Độ trễ nhiệt độ (deadband)", unit: "°C" },
  minOnSeconds: { label: "Thời gian chạy tối thiểu", unit: "giây" },
  minOffSeconds: { label: "Thời gian nghỉ tối thiểu", unit: "giây" },
  fanTargetSpeedPercent: { label: "Tốc độ quạt mục tiêu", unit: "%" },
  minTempC: { label: "Nhiệt độ an toàn tối thiểu", unit: "°C" },
  maxTempC: { label: "Nhiệt độ an toàn tối đa", unit: "°C" },
  maxHumidityPercent: { label: "Độ ẩm tối đa cho phép", unit: "%" },
  maxNh3Ppm: { label: "Trần khí NH₃ an toàn", unit: "ppm" },
  maxConsecutiveCommandsPerHour: { label: "Số lệnh tối đa mỗi giờ", unit: "lệnh/giờ" },
  cooldownSeconds: { label: "Thời gian chờ giữa hai lệnh", unit: "giây" },
};

function formatPolicyParamLabel(key: string): string {
  return POLICY_PARAM_META[key]?.label ?? key;
}

function formatParamValue(key: string, value: unknown): string {
  if (value === null || value === undefined) {
    return "—";
  }
  const unit = POLICY_PARAM_META[key]?.unit;
  if (typeof value === "number") {
    const formatted = value.toLocaleString("vi-VN");
    return unit ? `${formatted} ${unit}` : formatted;
  }
  if (typeof value === "boolean") {
    return value ? "Bật" : "Tắt";
  }
  if (typeof value === "string") {
    return unit ? `${value} ${unit}` : value;
  }
  return JSON.stringify(value);
}

function BrooderHeaterIcon({ active, className }: { active: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {/* Dây treo & chụp đèn sưởi hồng ngoại (chuồng úm gia cầm) */}
      <path d="M12 2.5v2" />
      <path d="M7.5 9.5a4.5 4.5 0 0 1 9 0l2 3.25H5.5l2-3.25Z" />
      <path d="M9.75 12.75a2.25 2.25 0 0 0 4.5 0" className={active ? "heater-bulb-core" : undefined} />
      {/* 3 làn sóng nhiệt toả xuống khi bật */}
      <g
        className={cn(
          "actuator-live-motion heater-heat-waves",
          active ? "heater-heat-waves--on opacity-100" : "opacity-0",
        )}
      >
        <path d="M8 16.5c.65.85-.65 1.75 0 2.75" />
        <path d="M12 16.75c.65.85-.65 1.75 0 2.75" />
        <path d="M16 16.5c.65.85-.65 1.75 0 2.75" />
      </g>
    </svg>
  );
}

function LightbulbRaysIcon({ active, className }: { active: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {/* 5 tia sáng toả nhẹ xung quanh bóng đèn khi bật */}
      <g
        className={cn(
          "actuator-live-motion lightbulb-rays",
          active ? "lightbulb-rays--on opacity-100" : "opacity-0",
        )}
      >
        <path d="M12 2.2v1.6" />
        <path d="M5.1 5.1l1.15 1.15" />
        <path d="M18.9 5.1l-1.15 1.15" />
        <path d="M2.5 11.5h1.6" />
        <path d="M19.9 11.5h1.6" />
      </g>
      <path
        d="M12 6.5a4.5 4.5 0 0 0-2.85 7.98c.55.44.85 1.07.95 1.77h3.8c.1-.7.4-1.33.95-1.77A4.5 4.5 0 0 0 12 6.5Z"
        className={active ? "lightbulb-lit-core" : undefined}
      />
      <path d="M9.75 19.25h4.5" />
      <path d="M10.5 21.5h3" />
    </svg>
  );
}

export function ControlPage() {
  const { user, isDemo, isStaffOnly, canAccessHouse } = useAuth();
  const { reduced } = useMotionPreference();
  const canManage =
    isDemo || (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER") ?? false);

  const [houses, setHouses] = useState<House[]>([]);
  const [houseId, setHouseId] = useState(isDemo ? "h-a" : "");

  // Demo interactive stores
  const [demoModes, setDemoModes] = useState<Record<string, ControlMode>>(() => ({
    ...DEMO_CONTROL_MODES,
  }));
  const [demoPolicies, setDemoPolicies] = useState<Record<string, ControlPolicy[]>>(() => ({
    ...DEMO_CONTROL_POLICIES,
  }));
  const [demoRecs, setDemoRecs] = useState<Record<string, ControlDecision[]>>(() =>
    getDemoRecommendations(),
  );

  useEffect(() => {
    if (!isDemo) return;
    const onChanged = () => setDemoRecs(getDemoRecommendations());
    window.addEventListener(RECOMMENDATIONS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(RECOMMENDATIONS_CHANGED_EVENT, onChanged);
  }, [isDemo]);
  const [demoDevices, setDemoDevices] = useState<Device[]>(() =>
    DEMO_DEVICES.map((d) => ({
      ...d,
      ...(d.configuration ? { configuration: { ...d.configuration } } : {}),
    })),
  );
  const [demoCommands, setDemoCommands] = useState<DeviceCommandDetail[]>([]);

  // Live stores
  const [mode, setMode] = useState<ControlMode | null>(null);
  const [policies, setPolicies] = useState<ControlPolicy[]>([]);
  const [recommendations, setRecommendations] = useState<ControlDecision[]>([]);
  const [liveDevices, setLiveDevices] = useState<Device[]>([]);
  const [liveCommands, setLiveCommands] = useState<DeviceCommandDetail[]>([]);

  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(isDemo ? "demo" : null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [updatingMode, setUpdatingMode] = useState(false);
  const [busyRecId, setBusyRecId] = useState<string | null>(null);
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);

  // Form tạo / sửa chính sách điều khiển
  const [policyFormMode, setPolicyFormMode] = useState<"closed" | "create" | "edit">("closed");
  const [editingPolicyId, setEditingPolicyId] = useState<string | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    name: "Chính sách thông gió & nhiệt ẩm an toàn",
    deadbandTempC: "0.5",
    minOnSeconds: "120",
    fanTargetSpeedPercent: "65",
    minTempC: "18",
    maxTempC: "36",
    maxHumidityPercent: "90",
    maxNh3Ppm: "25",
    active: true,
  });

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    api
      .get<PageResponse<House>>("/houses?page=0&size=100")
      .then((page) => {
        if (!cancelled) {
          const scoped = isStaffOnly
            ? page.content.filter((h) => canAccessHouse(h.id))
            : page.content;
          setHouses(scoped);
          setHouseId((current) =>
            scoped.some((h) => h.id === current) ? current : (scoped[0]?.id ?? ""),
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách chuồng");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, isStaffOnly, canAccessHouse]);

  const queryKey = `${houseId}|${reloadKey}`;
  const loading =
    !isDemo && Boolean(houseId) && (loadedKey === null || !loadedKey.startsWith(`${houseId}|`));

  useAutoRefresh(() => setReloadKey((k) => k + 1), 5_000, !isDemo && Boolean(houseId));

  useEffect(() => {
    if (isDemo || !houseId) return;
    let cancelled = false;
    Promise.all([
      fetchControlMode(houseId),
      fetchControlPolicies(houseId),
      fetchHouseRecommendations(houseId, 20),
      fetchDevices().catch(() => [] as Device[]),
    ])
      .then(async ([modeRes, policyList, recList, allDevices]) => {
        if (cancelled) return;
        setMode(modeRes);
        setPolicies(policyList);
        setRecommendations(recList);
        setLiveDevices(allDevices);
        setError(null);

        const houseActuators = allDevices.filter(
          (d) => d.houseId === houseId && isControllableDevice(d),
        );
        const cmdLists = await Promise.all(
          houseActuators.slice(0, 5).map((d) => fetchDeviceCommands(d.id, 0, 5).catch(() => [])),
        );
        if (!cancelled) {
          setLiveCommands(
            cmdLists
              .flat()
              .sort((a, b) => (b.issuedAt ?? "").localeCompare(a.issuedAt ?? ""))
              .slice(0, 10),
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được cấu hình điều khiển");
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
  }, [isDemo, houseId, queryKey]);

  const houseOptions = useMemo(() => {
    if (isDemo) {
      return Object.entries(DEMO_HOUSE_NAMES).map(([id, name]) => ({ id, name }));
    }
    return houses.map((house) => ({ id: house.id, name: house.name }));
  }, [houses, isDemo]);

  const shownMode = isDemo ? (demoModes[houseId] ?? demoModes["h-a"] ?? null) : mode;
  const shownPolicies = useMemo(
    () => (isDemo ? (demoPolicies[houseId] ?? []) : policies),
    [isDemo, houseId, demoPolicies, policies],
  );
  const shownRecommendations = isDemo ? (demoRecs[houseId] ?? []) : recommendations;
  const shownActuators = useMemo(() => {
    const source = isDemo ? demoDevices : liveDevices;
    return source.filter((d) => d.houseId === houseId && isControllableDevice(d));
  }, [isDemo, demoDevices, liveDevices, houseId]);
  const shownCommands = isDemo ? demoCommands : liveCommands;

  const activePolicyId = useMemo(
    () => shownPolicies.find((policy) => policy.active)?.id,
    [shownPolicies],
  );

  const handleSelectMode = async (nextMode: ControlModeType) => {
    if (!houseId || !canManage) return;
    setUpdatingMode(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        const updated: ControlMode = {
          houseId,
          mode: nextMode,
          ...(activePolicyId ? { policyId: activePolicyId } : {}),
          enabled: shownMode?.enabled ?? true,
          changedBy: "demo",
          changedAt: new Date().toISOString(),
        };
        setDemoModes((prev) => ({ ...prev, [houseId]: updated }));
        setNotice(`Đã chuyển chế độ sang ${COMMAND_SOURCE_LABELS[nextMode]} (dữ liệu mẫu Demo).`);
        return;
      }
      const updated = await updateControlMode(houseId, {
        mode: nextMode,
        ...(activePolicyId ? { policyId: activePolicyId } : {}),
        enabled: shownMode?.enabled ?? true,
      });
      setMode(updated);
      setNotice(`Đã chuyển chế độ sang ${COMMAND_SOURCE_LABELS[updated.mode]}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đổi được chế độ điều khiển");
    } finally {
      setUpdatingMode(false);
    }
  };

  const handleToggleEnabled = async () => {
    if (!houseId || !canManage || !shownMode) return;
    const safeMode: ControlModeType = shownMode.mode;
    setUpdatingMode(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        const updated: ControlMode = {
          ...shownMode,
          mode: safeMode,
          enabled: !shownMode.enabled,
          changedAt: new Date().toISOString(),
        };
        setDemoModes((prev) => ({ ...prev, [houseId]: updated }));
        setNotice(
          updated.enabled
            ? "Đã bật thực thi lệnh điều khiển (Demo)."
            : "Đã tạm dừng thực thi lệnh điều khiển (Demo).",
        );
        return;
      }
      const updated = await updateControlMode(houseId, {
        mode: safeMode,
        ...(shownMode.policyId ? { policyId: shownMode.policyId } : {}),
        enabled: !shownMode.enabled,
      });
      setMode(updated);
      setNotice(
        updated.enabled
          ? "Đã bật thực thi lệnh điều khiển."
          : "Đã tạm dừng thực thi lệnh điều khiển.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được trạng thái thực thi");
    } finally {
      setUpdatingMode(false);
    }
  };

  const handleDispatchCommand = async (
    device: Device,
    commandType: CommandType,
    desiredState: Record<string, unknown>,
  ) => {
    if (!canManage) return;
    setBusyDeviceId(device.id);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        const nowIso = new Date().toISOString();
        const cmd: DeviceCommandDetail = {
          commandId: makeClientUid("demo-cmd"),
          deviceId: device.id,
          commandType,
          desiredState,
          sourceMode: "MANUAL",
          actorId: "demo",
          status: "ACKNOWLEDGED",
          issuedAt: nowIso,
          acknowledgedAt: nowIso,
        };
        setDemoCommands((prev) => [cmd, ...prev].slice(0, 10));
        setDemoDevices((prev) =>
          prev.map((d) =>
            d.id === device.id
              ? {
                  ...d,
                  configuration: { ...(d.configuration ?? {}), ...desiredState },
                  lastSeenAt: nowIso,
                }
              : d,
          ),
        );
        setNotice(
          `Đã gửi lệnh ${COMMAND_TYPE_LABELS[commandType]} tới ${device.deviceCode} (dữ liệu mẫu Demo).`,
        );
        return;
      }
      const created = await sendDeviceCommand(device.id, {
        commandType,
        desiredState,
        sourceMode: "MANUAL",
        idempotencyKey: makeClientUid(`${device.id}-${commandType}`),
      });
      setNotice(
        `Đã phát lệnh ${COMMAND_TYPE_LABELS[commandType]} tới ${device.deviceCode} (${created.commandId.slice(0, 8)}…).`,
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gửi lệnh điều khiển thiết bị thất bại");
    } finally {
      setBusyDeviceId(null);
    }
  };

  const handleDecision = async (recommendationId: string, action: "accept" | "reject") => {
    if (!canManage) return;
    setBusyRecId(recommendationId);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        setDemoRecs(mutateDemoRecommendation(houseId, recommendationId, action));
        setNotice(
          action === "accept"
            ? "Đã chấp nhận đề xuất vận hành (dữ liệu mẫu Demo)."
            : "Đã từ chối đề xuất điều khiển (dữ liệu mẫu Demo).",
        );
        return;
      }
      if (action === "accept") {
        const res = await acceptRecommendation(recommendationId);
        setNotice(
          res.executed && res.commandId
            ? `Đã chấp nhận đề xuất và gửi lệnh ${res.commandId}.`
            : "Đã chấp nhận đề xuất vận hành.",
        );
      } else {
        await rejectRecommendation(recommendationId);
        setNotice("Đã từ chối đề xuất điều khiển.");
      }
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xử lý được đề xuất điều khiển");
    } finally {
      setBusyRecId(null);
    }
  };

  const openCreatePolicy = () => {
    setEditingPolicyId(null);
    setPolicyForm({
      name: "Chính sách thông gió & nhiệt ẩm an toàn",
      deadbandTempC: "0.5",
      minOnSeconds: "120",
      fanTargetSpeedPercent: "65",
      minTempC: "18",
      maxTempC: "36",
      maxHumidityPercent: "90",
      maxNh3Ppm: "25",
      active: true,
    });
    setPolicyFormMode("create");
    setNotice(null);
  };

  const openEditPolicy = (policy: ControlPolicy) => {
    setEditingPolicyId(policy.id);
    setPolicyForm({
      name: policy.name,
      deadbandTempC: readNumField(policy.config.deadbandTempC, 0.5),
      minOnSeconds: readNumField(policy.config.minOnSeconds, 120),
      fanTargetSpeedPercent: readNumField(policy.config.fanTargetSpeedPercent, 60),
      minTempC: readNumField(policy.safetyBounds.minTempC, 15),
      maxTempC: readNumField(policy.safetyBounds.maxTempC, 40),
      maxHumidityPercent: readNumField(policy.safetyBounds.maxHumidityPercent, 95),
      maxNh3Ppm: readNumField(policy.safetyBounds.maxNh3Ppm, 25),
      active: policy.active,
    });
    setPolicyFormMode("edit");
    setNotice(null);
  };

  const handleSavePolicy = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!houseId) return;
    setSavingPolicy(true);
    setError(null);
    setNotice(null);
    const config = {
      deadbandTempC: Number(policyForm.deadbandTempC) || 0.5,
      minOnSeconds: Number(policyForm.minOnSeconds) || 120,
      fanTargetSpeedPercent: Number(policyForm.fanTargetSpeedPercent) || 60,
    };
    const safetyBounds = {
      minTempC: Number(policyForm.minTempC) || 15,
      maxTempC: Number(policyForm.maxTempC) || 40,
      maxHumidityPercent: Number(policyForm.maxHumidityPercent) || 95,
      maxNh3Ppm: Number(policyForm.maxNh3Ppm) || 25,
    };
    try {
      if (isDemo) {
        const nowIso = new Date().toISOString();
        if (policyFormMode === "edit" && editingPolicyId) {
          setDemoPolicies((prev) => ({
            ...prev,
            [houseId]: (prev[houseId] ?? []).map((p) =>
              p.id === editingPolicyId
                ? {
                    ...p,
                    name: policyForm.name.trim(),
                    version: p.version + 1,
                    config,
                    safetyBounds,
                    active: policyForm.active,
                    updatedAt: nowIso,
                  }
                : policyForm.active
                  ? { ...p, active: false }
                  : p,
            ),
          }));
          setNotice("Đã cập nhật chính sách điều khiển (dữ liệu mẫu Demo).");
        } else {
          const created: ControlPolicy = {
            id: makeClientUid("demo-pol"),
            houseId,
            name: policyForm.name.trim(),
            version: 1,
            config,
            safetyBounds,
            active: policyForm.active,
            createdBy: "demo",
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          setDemoPolicies((prev) => ({
            ...prev,
            [houseId]: [
              created,
              ...(prev[houseId] ?? []).map((p) =>
                policyForm.active ? { ...p, active: false } : p,
              ),
            ],
          }));
          setNotice("Đã tạo chính sách điều khiển mới (dữ liệu mẫu Demo).");
        }
        setPolicyFormMode("closed");
        return;
      }

      if (policyFormMode === "edit" && editingPolicyId) {
        await updateControlPolicy(houseId, editingPolicyId, {
          name: policyForm.name.trim(),
          config,
          safetyBounds,
          active: policyForm.active,
        });
        setNotice("Đã cập nhật chính sách điều khiển.");
      } else {
        await createControlPolicy(houseId, {
          name: policyForm.name.trim(),
          config,
          safetyBounds,
          active: policyForm.active,
        });
        setNotice("Đã tạo chính sách điều khiển mới.");
      }
      setPolicyFormMode("closed");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được chính sách điều khiển");
    } finally {
      setSavingPolicy(false);
    }
  };

  const deviceCodeById = useMemo(() => {
    const all = isDemo ? demoDevices : liveDevices;
    return Object.fromEntries(all.map((d) => [d.id, d.deviceCode]));
  }, [isDemo, demoDevices, liveDevices]);

  return (
    <div className="cine-page space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Điều khiển thiết bị
          </h1>
          <p className="text-sm text-muted-foreground">
            Quản lý chế độ vận hành, gửi lệnh thủ công tới quạt/đèn sưởi, duyệt đề xuất AI hỗ trợ và
            thiết lập giới hạn an toàn cứng.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#/reports"
            className="inline-flex items-center gap-1 rounded-xl border border-border/80 bg-card/60 px-3 py-1.5 text-xs font-semibold text-primary-text backdrop-blur-md transition-colors hover:bg-secondary/75"
          >
            Lịch sử điều khiển
            <ArrowRight className="size-3.5" aria-hidden />
          </a>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading || isDemo || !houseId}
          >
            <RefreshCw className="size-4" aria-hidden />
            Làm mới
          </Button>
        </div>
      </div>

      <details
        data-tour="control-safety"
        className="glass-surface group rounded-2xl border border-normal/35 bg-normal/10 px-4 py-2.5 text-sm text-foreground"
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">
          <span className="inline-flex items-center gap-2">
            <ShieldAlert className="size-4 shrink-0 text-normal" aria-hidden />
            <span className="text-xs font-semibold sm:text-sm">
              Rào chắn an toàn đang bật · Tự động có kiểm soát (Safe-State)
            </span>
          </span>
          <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-normal group-open:hidden">
            Chi tiết
          </span>
          <span className="hidden shrink-0 whitespace-nowrap text-xs font-semibold text-muted-foreground group-open:inline">
            Thu gọn
          </span>
        </summary>
        <p className="mt-2 border-t border-normal/25 pt-2 text-xs leading-relaxed text-muted-foreground">
          Chế độ Tự động chỉ phát lệnh khi có chính sách an toàn đang áp dụng và dữ liệu cảm biến
          còn mới, hợp lệ; hệ thống tự chặn lệnh nếu cảm biến lỗi hoặc trễ tín hiệu, và thiết bị tự
          đưa về trạng thái an toàn (Safe-State) khi mất kết nối. AI không bao giờ điều khiển trực
          tiếp thiết bị.
        </p>
      </details>

      {isStaffOnly ? (
        <div
          role="status"
          className="rounded-md border border-attention/40 bg-attention/10 px-3.5 py-2 text-xs text-attention"
        >
          Tài khoản STAFF chỉ xem trạng thái điều khiển trong các chuồng được phân công. Thay đổi
          chế độ, chính sách hoặc phát lệnh chấp hành yêu cầu vai trò Quản lý trang trại hoặc Quản
          trị viên.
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

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Chuồng vận hành
          </span>
          {houseOptions.length > 0 && houseOptions.length <= 6 ? (
            <SlidingTabs
              role="group"
              ariaLabel="Chọn chuồng vận hành"
              size="sm"
              value={houseId}
              onChange={(next) => {
                setHouseId(next);
                setNotice(null);
              }}
              items={houseOptions.map((option) => ({
                value: option.id,
                label: option.name.split("—")[0]?.trim() || option.name,
              }))}
            />
          ) : (
            <select
              aria-label="Chọn chuồng vận hành"
              className={selectClass}
              value={houseId}
              onChange={(event) => {
                setHouseId(event.target.value);
                setNotice(null);
              }}
            >
              {houseOptions.length === 0 ? <option value="">Chưa có chuồng</option> : null}
              {houseOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {shownMode ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Trạng thái chuồng:</span>
            <StatusBadge tone={controlModeTone(shownMode.mode)}>
              {COMMAND_SOURCE_LABELS[shownMode.mode]}
            </StatusBadge>
            <StatusBadge tone={shownMode.enabled ? "normal" : "critical"}>
              {shownMode.enabled ? "Cho phép thực thi" : "Tạm dừng"}
            </StatusBadge>
          </div>
        ) : null}
      </Card>

      {!houseId && !isDemo ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Chưa có chuồng nào. Tạo chuồng ở mục Trang trại & Chuồng trước khi cấu hình điều khiển.
        </Card>
      ) : loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Đang tải cấu hình điều khiển…
        </div>
      ) : (
        <>
          {/* Chế độ điều khiển */}
          <section className="space-y-3" aria-label="Chế độ điều khiển">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden />
                <h2 className="text-base font-semibold text-foreground">Chế độ điều khiển</h2>
              </div>
              {canManage && shownMode ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={updatingMode}
                  onClick={() => void handleToggleEnabled()}
                >
                  <Power className="size-4" aria-hidden />
                  {shownMode.enabled ? "Tạm dừng thực thi" : "Bật lại thực thi"}
                </Button>
              ) : null}
            </div>

            <div key={`modes-${houseId}`} className="cine-stagger grid gap-3 md:grid-cols-3">
              {(
                [
                  {
                    value: "MANUAL" as const,
                    title: "Thủ công",
                    desc: "Người vận hành chủ động bật/tắt thiết bị. Không tự phát lệnh từ AI.",
                  },
                  {
                    value: "AI_ASSISTED" as const,
                    title: "AI hỗ trợ",
                    desc: "AI tạo đề xuất theo dữ liệu cảm biến; quản lý xem xét và duyệt từng lệnh.",
                  },
                  {
                    value: "AUTOMATIC" as const,
                    title: "Tự động",
                    desc: "Tự điều khiển quạt theo ngưỡng và chính sách an toàn đang áp dụng; tự chặn khi cảm biến lỗi hoặc mất tín hiệu.",
                  },
                ] as const
              ).map((item) => {
                const selected = shownMode?.mode === item.value;
                return (
                  <Card
                    key={item.value}
                    className={cn(
                      "cine-interactive flex flex-col justify-between gap-3 p-4",
                      selected && "cine-sheen border-primary/60 bg-primary/5",
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{item.title}</span>
                        {selected ? <StatusBadge tone="normal">Đang chọn</StatusBadge> : null}
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={selected ? "secondary" : "outline"}
                      disabled={!canManage || updatingMode || selected}
                      onClick={() => void handleSelectMode(item.value)}
                    >
                      {selected ? "Đang áp dụng" : `Chọn ${item.title}`}
                    </Button>
                  </Card>
                );
              })}
            </div>

            {shownMode?.changedAt ? (
              <p className="text-xs text-muted-foreground">
                Cập nhật chế độ gần nhất: {formatRelative(shownMode.changedAt)} (
                {formatDate(shownMode.changedAt)})
              </p>
            ) : null}
          </section>

          {/* Điều khiển trực tiếp thiết bị chấp hành */}
          <section
            data-tour="control-actuators"
            className="space-y-3"
            aria-label="Điều khiển thiết bị chấp hành"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="size-4 text-primary-text" aria-hidden />
                <h2 className="text-base font-semibold text-foreground">
                  Thiết bị chấp hành trong chuồng ({shownActuators.length})
                </h2>
              </div>
              <a
                href="#/iot"
                className="text-xs font-semibold text-primary-text underline-offset-4 hover:underline"
              >
                Đăng ký thêm thiết bị tại Giám sát IoT →
              </a>
            </div>

            {shownActuators.length === 0 ? (
              <Card className="p-6 text-center text-sm text-muted-foreground">
                Chuồng này chưa đăng ký thiết bị chấp hành (Quạt, Đèn sưởi, Đèn chiếu sáng).
              </Card>
            ) : (
              <div
                className={cn(
                  "cine-stagger grid gap-3 sm:grid-cols-2",
                  shownActuators.length === 4 ? "lg:grid-cols-2" : "lg:grid-cols-3",
                )}
              >
                {shownActuators.map((actuator) => {
                  const busy = busyDeviceId === actuator.id;
                  const power = actuator.configuration?.power;
                  const speed = actuator.configuration?.speedPercent;
                  const targetC = actuator.configuration?.targetC;
                  const isFan =
                    actuator.deviceType === "ACTUATOR_FAN" ||
                    actuator.deviceType === "ACTUATOR_VENT" ||
                    actuator.deviceType === "GATEWAY";
                  const isHeater = actuator.deviceType === "ACTUATOR_HEATER";
                  const isLight = actuator.deviceType === "ACTUATOR_LIGHT";
                  const isOn = power === "ON";
                  const fanPct = isOn ? (typeof speed === "number" ? speed : 70) : 0;
                  const heaterPct = isOn
                    ? Math.min(100, Math.max(20, (((typeof targetC === "number" ? targetC : 30) - 24) / 10) * 100))
                    : 0;
                  const lightPct = isOn ? 100 : 0;
                  const barPercent = isFan ? fanPct : isHeater ? heaterPct : lightPct;

                  return (
                    <Card
                      key={actuator.id}
                      className={cn(
                        "cine-interactive relative flex flex-col justify-between gap-4 overflow-hidden p-5 transition-[border-color,box-shadow] duration-300",
                        isOn
                          ? isHeater
                            ? "border-attention/50 shadow-[0_12px_30px_-16px_rgb(245_158_11_/_0.32)]"
                            : "border-primary/45 shadow-[0_12px_30px_-16px_rgb(245_158_11_/_0.22)]"
                          : "border-border/80",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "pointer-events-none absolute inset-0 transition-opacity duration-300",
                          isHeater
                            ? "bg-[radial-gradient(75%_75%_at_95%_0%,rgb(249_115_22_/_0.15),transparent_70%)]"
                            : isLight
                              ? "bg-[radial-gradient(70%_70%_at_95%_0%,rgb(245_158_11_/_0.08),transparent_70%)]"
                              : "bg-[radial-gradient(75%_75%_at_95%_0%,rgb(245_158_11_/_0.12),transparent_70%)]",
                          isOn ? "opacity-100" : "opacity-0",
                        )}
                      />
                      <div className="relative">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span
                              className={cn(
                                "glass-medallion relative h-11 w-11 shrink-0 overflow-hidden transition-[background-color,border-color,color,box-shadow] duration-300",
                                isOn
                                  ? isHeater
                                    ? "border-attention/50 bg-attention/16 text-attention shadow-[0_0_22px_-6px_rgb(245_158_11_/_0.58)]"
                                    : isLight
                                      ? "border-primary/40 bg-primary/10 text-primary-text"
                                      : "border-primary/50 bg-primary/12 text-primary-text"
                                  : "text-muted-foreground",
                              )}
                            >
                              {isFan ? (
                                <Fan
                                  className={cn(
                                    "actuator-live-motion relative z-10 size-5 transition-transform duration-300",
                                    isOn &&
                                      (typeof speed === "number" && speed >= 90
                                        ? "motion-safe:animate-[spin_0.95s_linear_infinite]"
                                        : typeof speed === "number" && speed >= 60
                                          ? "motion-safe:animate-[spin_1.75s_linear_infinite]"
                                          : "motion-safe:animate-[spin_2.9s_linear_infinite]"),
                                  )}
                                  aria-hidden
                                />
                              ) : isHeater ? (
                                <BrooderHeaterIcon active={isOn} className="relative z-10 size-5" />
                              ) : (
                                <LightbulbRaysIcon active={isOn} className="relative z-10 size-5" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <span className="block truncate font-mono text-sm font-bold text-foreground">
                                {actuator.deviceCode}
                              </span>
                              <p className="truncate text-xs text-muted-foreground">
                                {DEVICE_TYPE_LABELS[actuator.deviceType]} · {actuator.protocol}
                              </p>
                            </div>
                          </div>
                          <StatusBadge tone={deviceStatusTone(actuator.status)}>
                            {DEVICE_STATUS_LABELS[actuator.status]}
                          </StatusBadge>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                          <StatusBadge tone={isOn ? "normal" : "secondary"}>
                            {isOn ? "Đang bật (ON)" : "Đang tắt (OFF)"}
                          </StatusBadge>
                          {typeof speed === "number" ? (
                            <StatusBadge tone="default">
                              Tốc độ <SmoothNumber value={isOn ? speed : 0} suffix="%" />
                            </StatusBadge>
                          ) : null}
                          {typeof targetC === "number" ? (
                            <StatusBadge tone="attention">
                              Mục tiêu <SmoothNumber value={targetC} suffix="°C" />
                            </StatusBadge>
                          ) : null}
                        </div>

                        <div className="mt-3">
                          <AnimatedProgressBar
                            percent={barPercent}
                            barClassName={
                              isOn
                                ? isHeater
                                  ? "gradient-orange"
                                  : "gradient-primary"
                                : "bg-muted-foreground/30"
                            }
                            trackClassName="h-1.5 w-full"
                            durationMs={680}
                            reactiveDurationMs={520}
                          />
                        </div>
                      </div>

                      <div className="relative space-y-2.5 border-t border-border/50 pt-3.5">
                        {/* Công tắc trượt 2 trạng thái: viên thuốc sáng lướt mượt giữa Bật thiết bị ↔ Tắt kèm hover nổi rõ */}
                        <div
                          role="group"
                          aria-label={`Nguồn ${actuator.deviceCode}`}
                          className="glass-inset relative grid grid-cols-2 rounded-full p-1"
                        >
                          <span
                            aria-hidden
                            className={cn(
                              "pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-full",
                              !reduced &&
                                "transition-[transform,background-color,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                              isOn
                                ? "translate-x-0 gradient-primary"
                                : "translate-x-full border border-critical/45 bg-critical/18 shadow-[0_6px_18px_-8px_rgb(239_68_68_/_0.45)]",
                            )}
                          />
                          <button
                            type="button"
                            aria-pressed={isOn}
                            disabled={!canManage || busy}
                            onClick={() =>
                              void handleDispatchCommand(actuator, "TURN_ON", { power: "ON" })
                            }
                            className={cn(
                              "relative z-10 inline-flex h-8 touch-manipulation items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-[color,background-color,transform,filter] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 motion-safe:active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                              isOn
                                ? "text-primary-foreground hover:brightness-110"
                                : "text-muted-foreground hover:bg-primary/14 hover:text-primary-text",
                            )}
                          >
                            <Power className="size-3.5 shrink-0" aria-hidden />
                            Bật thiết bị
                          </button>
                          <button
                            type="button"
                            aria-pressed={!isOn}
                            disabled={!canManage || busy}
                            onClick={() =>
                              void handleDispatchCommand(actuator, "TURN_OFF", { power: "OFF" })
                            }
                            className={cn(
                              "relative z-10 inline-flex h-8 touch-manipulation items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-[color,background-color,transform,filter] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 motion-safe:active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                              !isOn
                                ? "text-critical hover:bg-critical/10"
                                : "text-muted-foreground hover:bg-critical/14 hover:text-critical",
                            )}
                          >
                            <PowerOff className="size-3.5 shrink-0" aria-hidden />
                            Tắt
                          </button>
                        </div>

                        {isFan ? (
                          <div className="glass-subtile flex items-center justify-between gap-1 rounded-full p-1 text-xs">
                            <span className="pl-2.5 text-muted-foreground">Công suất:</span>
                            <div className="flex items-center gap-1">
                              {[40, 70, 100].map((pct) => (
                                <button
                                  key={pct}
                                  type="button"
                                  disabled={!canManage || busy}
                                  onClick={() =>
                                    void handleDispatchCommand(actuator, "SET_SPEED", {
                                      power: "ON",
                                      speed: pct,
                                      speedPercent: pct,
                                    })
                                  }
                                  className={cn(
                                    "touch-manipulation rounded-full px-3 py-1 font-mono text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-200 motion-safe:active:scale-[0.95] disabled:opacity-50",
                                    speed === pct && isOn
                                      ? "gradient-primary text-primary-foreground shadow-sm"
                                      : "text-foreground hover:bg-primary/14 hover:text-primary-text",
                                  )}
                                >
                                  {pct}%
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                        {isHeater ? (
                          <div className="glass-subtile flex items-center justify-between gap-1 rounded-full p-1 text-xs">
                            <span className="pl-2.5 text-muted-foreground">Nhiệt sưởi:</span>
                            <div className="flex items-center gap-1">
                              {[28, 30, 32].map((deg) => (
                                <button
                                  key={deg}
                                  type="button"
                                  disabled={!canManage || busy}
                                  onClick={() =>
                                    void handleDispatchCommand(actuator, "SET_TARGET", {
                                      power: "ON",
                                      targetC: deg,
                                    })
                                  }
                                  className={cn(
                                    "touch-manipulation rounded-full px-3 py-1 font-mono text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-200 motion-safe:active:scale-[0.95] disabled:opacity-50",
                                    targetC === deg && isOn
                                      ? "gradient-primary text-primary-foreground shadow-sm"
                                      : "text-foreground hover:bg-primary/14 hover:text-primary-text",
                                  )}
                                >
                                  {deg}°C
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                        {isLight ? (
                          <div className="glass-subtile flex items-center justify-between gap-2 rounded-full px-3.5 py-1.5 text-xs">
                            <span className="text-muted-foreground">Chiếu sáng chuồng:</span>
                            <span
                              className={cn(
                                "font-semibold",
                                isOn ? "text-primary-text" : "text-muted-foreground",
                              )}
                            >
                              {isOn ? "Đang bật sáng (100%)" : "Chế độ nghỉ (0%)"}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}

            {shownCommands.length > 0 ? (
              <Card className="overflow-x-auto p-3">
                <div className="mb-2 text-xs font-semibold text-muted-foreground">
                  Lệnh phát gần nhất
                </div>
                <div className="space-y-1.5 text-xs">
                  {shownCommands.slice(0, 5).map((cmd) => (
                    <div
                      key={cmd.commandId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/50 px-3 py-2"
                    >
                      <span className="font-mono font-semibold text-foreground">
                        {deviceCodeById[cmd.deviceId] ?? cmd.deviceId.slice(0, 8)}
                      </span>
                      <span>{COMMAND_TYPE_LABELS[cmd.commandType]}</span>
                      <StatusBadge tone={commandStatusTone(cmd.status)}>
                        {COMMAND_STATUS_LABELS[cmd.status]}
                      </StatusBadge>
                      <span className="text-muted-foreground tabular">
                        {formatRelative(cmd.issuedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}
          </section>

          {/* Đề xuất điều khiển */}
          <section
            data-tour="control-recommendations"
            className="space-y-3"
            aria-label="Đề xuất điều khiển"
          >
            <h2 className="text-base font-semibold text-foreground">
              Đề xuất & quyết định điều khiển ({shownRecommendations.length})
            </h2>
            {shownRecommendations.length === 0 ? (
              <Card className="p-8 text-center text-sm text-muted-foreground">
                Chưa có đề xuất điều khiển nào cho chuồng này. Khi AI hoặc quy tắc cảnh báo phát
                hiện rủi ro, đề xuất sẽ hiện tại đây để quản lý duyệt.
              </Card>
            ) : (
              <div key={`recs-${houseId}`} className="cine-stagger space-y-2">
                {shownRecommendations.map((rec) => {
                  const status = recommendationStatus(rec.decision);
                  const summary = recommendationSummary(rec.decision);
                  const isPending = status === "PENDING_APPROVAL";
                  const targetType =
                    typeof rec.decision?.targetType === "string"
                      ? rec.decision.targetType
                      : undefined;
                  return (
                    <Card key={rec.id} className="cine-interactive p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge tone={REC_STATUS_TONES[status]}>
                              {REC_STATUS_LABELS[status]}
                            </StatusBadge>
                            <StatusBadge tone={controlModeTone(rec.mode)}>
                              {COMMAND_SOURCE_LABELS[rec.mode]}
                            </StatusBadge>
                            <StatusBadge tone="secondary">
                              {CONTROL_TRIGGER_LABELS[rec.triggerType]}
                            </StatusBadge>
                            {targetType === "STAFF" ? (
                              <StatusBadge tone="cold">Thao tác nhân viên</StatusBadge>
                            ) : null}
                          </div>
                          <p className="text-sm font-medium text-foreground">{summary}</p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular">
                            <span>Thời điểm: {formatDate(rec.createdAt)}</span>
                            <span>
                              {rec.executed ? "Đã phát lệnh thiết bị" : "Chưa phát lệnh thiết bị"}
                            </span>
                            {rec.commandId ? (
                              <span className="font-mono">Lệnh: {rec.commandId}</span>
                            ) : null}
                          </div>
                        </div>

                        {isPending ? (
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              disabled={!canManage || busyRecId === rec.id}
                              onClick={() => void handleDecision(rec.id, "accept")}
                            >
                              <Check className="size-4" aria-hidden />
                              {busyRecId === rec.id ? "Đang xử lý…" : "Chấp nhận"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!canManage || busyRecId === rec.id}
                              onClick={() => void handleDecision(rec.id, "reject")}
                            >
                              <X className="size-4" aria-hidden />
                              Từ chối
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Chính sách và giới hạn an toàn */}
          <section className="space-y-3" aria-label="Chính sách và giới hạn an toàn">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">
                Chính sách điều khiển & giới hạn an toàn ({shownPolicies.length})
              </h2>
              {canManage ? (
                <Button variant="outline" size="sm" onClick={openCreatePolicy}>
                  <Plus className="size-4" aria-hidden />
                  Tạo chính sách mới
                </Button>
              ) : null}
            </div>

            {policyFormMode !== "closed" ? (
              <Card className="cine-panel p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {policyFormMode === "edit"
                      ? "Cập nhật chính sách & giới hạn an toàn"
                      : "Tạo chính sách điều khiển mới"}
                  </h3>
                  <Button variant="ghost" size="sm" onClick={() => setPolicyFormMode("closed")}>
                    Đóng
                  </Button>
                </div>
                <form
                  className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                  onSubmit={(event) => void handleSavePolicy(event)}
                >
                  <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
                    <span className="mb-1 block">Tên chính sách *</span>
                    <input
                      required
                      maxLength={255}
                      className={cn(selectClass, "w-full")}
                      value={policyForm.name}
                      onChange={(e) => setPolicyForm((c) => ({ ...c, name: e.target.value }))}
                    />
                  </label>
                  <label className="text-xs font-semibold text-muted-foreground">
                    <span className="mb-1 block">Độ trễ nhiệt deadband (°C)</span>
                    <input
                      type="number"
                      step="0.1"
                      className={cn(selectClass, "w-full tabular")}
                      value={policyForm.deadbandTempC}
                      onChange={(e) =>
                        setPolicyForm((c) => ({ ...c, deadbandTempC: e.target.value }))
                      }
                    />
                  </label>
                  <label className="text-xs font-semibold text-muted-foreground">
                    <span className="mb-1 block">Tốc độ quạt mục tiêu (%)</span>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      className={cn(selectClass, "w-full tabular")}
                      value={policyForm.fanTargetSpeedPercent}
                      onChange={(e) =>
                        setPolicyForm((c) => ({ ...c, fanTargetSpeedPercent: e.target.value }))
                      }
                    />
                  </label>
                  <label className="text-xs font-semibold text-muted-foreground">
                    <span className="mb-1 block">Nhiệt độ an toàn tối thiểu (°C)</span>
                    <input
                      type="number"
                      step="0.5"
                      className={cn(selectClass, "w-full tabular")}
                      value={policyForm.minTempC}
                      onChange={(e) => setPolicyForm((c) => ({ ...c, minTempC: e.target.value }))}
                    />
                  </label>
                  <label className="text-xs font-semibold text-muted-foreground">
                    <span className="mb-1 block">Nhiệt độ an toàn tối đa (°C)</span>
                    <input
                      type="number"
                      step="0.5"
                      className={cn(selectClass, "w-full tabular")}
                      value={policyForm.maxTempC}
                      onChange={(e) => setPolicyForm((c) => ({ ...c, maxTempC: e.target.value }))}
                    />
                  </label>
                  <label className="text-xs font-semibold text-muted-foreground">
                    <span className="mb-1 block">Độ ẩm tối đa (%)</span>
                    <input
                      type="number"
                      min={30}
                      max={100}
                      className={cn(selectClass, "w-full tabular")}
                      value={policyForm.maxHumidityPercent}
                      onChange={(e) =>
                        setPolicyForm((c) => ({ ...c, maxHumidityPercent: e.target.value }))
                      }
                    />
                  </label>
                  <label className="text-xs font-semibold text-muted-foreground">
                    <span className="mb-1 block">Trần NH₃ an toàn (ppm)</span>
                    <input
                      type="number"
                      min={5}
                      max={100}
                      className={cn(selectClass, "w-full tabular")}
                      value={policyForm.maxNh3Ppm}
                      onChange={(e) => setPolicyForm((c) => ({ ...c, maxNh3Ppm: e.target.value }))}
                    />
                  </label>
                  <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
                    <Button type="submit" size="sm" disabled={savingPolicy}>
                      {savingPolicy ? "Đang lưu…" : "Lưu chính sách"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setPolicyFormMode("closed")}
                    >
                      Huỷ
                    </Button>
                  </div>
                </form>
              </Card>
            ) : null}

            {shownPolicies.length === 0 ? (
              <Card className="p-8 text-center text-sm text-muted-foreground">
                Chưa có chính sách điều khiển cho chuồng này. Thiết lập chính sách kèm giới hạn an
                toàn cứng trước khi sử dụng chế độ AI hỗ trợ.
              </Card>
            ) : (
              <div key={`pols-${houseId}`} className="cine-stagger space-y-3">
                {shownPolicies.map((policy) => {
                  const configEntries = Object.entries(policy.config ?? {});
                  const safetyEntries = Object.entries(policy.safetyBounds ?? {});
                  return (
                    <Card key={policy.id} className="cine-interactive p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">{policy.name}</span>
                          <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                            v{policy.version}
                          </span>
                          <StatusBadge tone={policy.active ? "normal" : "secondary"}>
                            {policy.active ? "Đang áp dụng" : "Không hoạt động"}
                          </StatusBadge>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground tabular">
                            Cập nhật: {formatDate(policy.updatedAt ?? policy.createdAt)}
                          </span>
                          {canManage ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditPolicy(policy)}
                            >
                              <Pencil className="size-3.5" aria-hidden />
                              Sửa
                            </Button>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 border-t border-border pt-4 md:grid-cols-2">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Cấu hình vận hành
                          </div>
                          {configEntries.length === 0 ? (
                            <p className="mt-2 text-xs text-muted-foreground">Không có tham số.</p>
                          ) : (
                            <dl className="mt-2 divide-y divide-border/50 text-xs">
                              {configEntries.map(([key, value]) => (
                                <div
                                  key={key}
                                  className="flex items-baseline justify-between gap-4 py-1.5"
                                >
                                  <dt className="font-medium text-muted-foreground">
                                    {formatPolicyParamLabel(key)}
                                  </dt>
                                  <dd className="shrink-0 text-right font-mono font-semibold text-foreground tabular">
                                    {formatParamValue(key, value)}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          )}
                        </div>

                        <div className="border-t border-border pt-4 md:border-l-2 md:border-t-0 md:border-l-attention/60 md:pl-4 md:pt-0">
                          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground">
                            <ShieldCheck className="size-4 shrink-0 text-attention" aria-hidden />
                            Giới hạn an toàn cứng
                          </div>
                          {safetyEntries.length === 0 ? (
                            <p className="mt-2 text-xs text-muted-foreground">
                              Chưa khai báo giới hạn an toàn.
                            </p>
                          ) : (
                            <dl className="mt-2 divide-y divide-border/50 text-xs">
                              {safetyEntries.map(([key, value]) => (
                                <div
                                  key={key}
                                  className="flex items-baseline justify-between gap-4 py-1.5"
                                >
                                  <dt className="font-medium text-muted-foreground">
                                    {formatPolicyParamLabel(key)}
                                  </dt>
                                  <dd className="shrink-0 text-right font-mono font-semibold text-foreground tabular">
                                    {formatParamValue(key, value)}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
