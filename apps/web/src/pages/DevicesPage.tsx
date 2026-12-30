import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, Cpu, Pencil, Plus, RefreshCw } from "lucide-react";
import {
  DEMO_DEVICES,
  DEMO_HOUSE_NAMES,
  fetchDevices,
  filterDevices,
  registerDevice,
  updateDevice,
} from "../api/devices";
import { api } from "../api/client";
import { DEVICE_STATUS_LABELS, DEVICE_TYPE_LABELS } from "../api/labels";
import type {
  Device,
  DeviceProtocol,
  DeviceStatus,
  DeviceType,
  House,
  PageResponse,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { deviceStatusTone } from "../components/badges";
import { StatusBadge } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatRelative } from "../lib/format";
import { cn } from "../lib/utils";

const STATUS_OPTIONS: DeviceStatus[] = ["ONLINE", "STALE", "OFFLINE", "ERROR", "MAINTENANCE"];
const TYPE_OPTIONS: DeviceType[] = [
  "GATEWAY",
  "SENSOR_TEMP_HUM",
  "SENSOR_AIR_QUALITY",
  "CAMERA",
  "ACTUATOR_FAN",
  "ACTUATOR_HEATER",
  "ACTUATOR_LIGHT",
  "ACTUATOR_VENT",
];
const PROTOCOL_OPTIONS: DeviceProtocol[] = ["MQTT", "HTTP", "MODBUS", "ONEWIRE"];

const selectClass =
  "h-9 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

export function DevicesPage({ embedded = false }: { embedded?: boolean }) {
  const { isDemo, user, isStaffOnly, canAccessHouse } = useAuth();
  const canWrite =
    isDemo || (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER") ?? false);

  const [devices, setDevices] = useState<Device[]>(() =>
    isDemo ? DEMO_DEVICES.map((d) => ({ ...d })) : [],
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const [status, setStatus] = useState<DeviceStatus | "">("");
  const [houseId, setHouseId] = useState("");

  const [houses, setHouses] = useState<House[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingDevice, setEditingDevice] = useState<Device | null>(null);
  const [editForm, setEditForm] = useState({
    houseId: "",
    protocol: "MQTT" as DeviceProtocol,
    firmwareVersion: "",
    status: "ONLINE" as DeviceStatus,
  });
  const [form, setForm] = useState({
    houseId: "",
    deviceCode: "",
    deviceType: "SENSOR_TEMP_HUM" as DeviceType,
    protocol: "MQTT" as DeviceProtocol,
  });
  const [saving, setSaving] = useState(false);

  const loading = !isDemo && loadedKey !== String(reloadKey);

  useEffect(() => {
    if (isDemo) {
      return;
    }
    let cancelled = false;
    fetchDevices()
      .then((list) => {
        if (!cancelled) {
          setDevices(list);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách thiết bị");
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
        /* bộ lọc chuồng là phụ; lỗi không chặn danh sách thiết bị */
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo]);

  const houseOptions = useMemo(() => {
    if (isDemo) {
      return Object.entries(DEMO_HOUSE_NAMES).map(([id, name]) => ({ id, name }));
    }
    const scoped = isStaffOnly ? houses.filter((h) => canAccessHouse(h.id)) : houses;
    return scoped.map((house) => ({ id: house.id, name: house.name }));
  }, [houses, isDemo, isStaffOnly, canAccessHouse]);

  const houseName = (id?: string) => {
    if (!id) {
      return "—";
    }
    if (isDemo) {
      return DEMO_HOUSE_NAMES[id] ?? id;
    }
    return houses.find((house) => house.id === id)?.name ?? id;
  };

  const scopedDevices = useMemo(
    () => (isStaffOnly ? devices.filter((d) => !d.houseId || canAccessHouse(d.houseId)) : devices),
    [devices, isStaffOnly, canAccessHouse],
  );

  const visible = useMemo(
    () => filterDevices(scopedDevices, { status, houseId }),
    [scopedDevices, status, houseId],
  );

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const targetHouse = form.houseId || houseOptions[0]?.id || "";
      if (isDemo) {
        const created: Device = {
          id: `demo-device-${Date.now()}`,
          ...(targetHouse ? { houseId: targetHouse } : {}),
          deviceCode: form.deviceCode.trim().toUpperCase(),
          deviceType: form.deviceType,
          protocol: form.protocol,
          status: "ONLINE",
          firmwareVersion: "1.5.0",
          lastSeenAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        };
        setDevices((prev) => [created, ...prev]);
        setShowForm(false);
        setForm({ houseId: "", deviceCode: "", deviceType: "SENSOR_TEMP_HUM", protocol: "MQTT" });
        setNotice("Đã đăng ký thiết bị mới (dữ liệu mẫu Demo).");
        return;
      }
      await registerDevice({
        houseId: targetHouse,
        deviceCode: form.deviceCode.trim(),
        deviceType: form.deviceType,
        protocol: form.protocol,
      });
      setShowForm(false);
      setForm({ houseId: "", deviceCode: "", deviceType: "SENSOR_TEMP_HUM", protocol: "MQTT" });
      setNotice("Đã đăng ký thiết bị IoT mới.");
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đăng ký được thiết bị");
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (device: Device) => {
    setEditingDevice(device);
    setEditForm({
      houseId: device.houseId ?? "",
      protocol: device.protocol,
      firmwareVersion: device.firmwareVersion ?? "",
      status: device.status,
    });
    setNotice(null);
  };

  const handleUpdateDevice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingDevice) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        setDevices((prev) =>
          prev.map((d) =>
            d.id === editingDevice.id
              ? {
                  ...d,
                  ...(editForm.houseId ? { houseId: editForm.houseId } : {}),
                  protocol: editForm.protocol,
                  ...(editForm.firmwareVersion.trim()
                    ? { firmwareVersion: editForm.firmwareVersion.trim() }
                    : {}),
                  status: editForm.status,
                }
              : d,
          ),
        );
        setEditingDevice(null);
        setNotice("Đã cập nhật cấu hình thiết bị (dữ liệu mẫu Demo).");
        return;
      }
      const updated = await updateDevice(editingDevice.id, {
        ...(editForm.houseId ? { houseId: editForm.houseId } : {}),
        protocol: editForm.protocol,
        ...(editForm.firmwareVersion.trim()
          ? { firmwareVersion: editForm.firmwareVersion.trim() }
          : {}),
        status: editForm.status,
      });
      setDevices((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setEditingDevice(null);
      setNotice(`Đã cập nhật thiết bị ${updated.deviceCode}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được thiết bị");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={cn(!embedded && "cine-page", "space-y-4")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {embedded ? (
            <h2 className="text-base font-semibold text-foreground">
              Danh mục thiết bị IoT & chấp hành ({visible.length})
            </h2>
          ) : (
            <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
              Thiết bị
            </h1>
          )}
          <p className="text-sm text-muted-foreground">
            {isDemo
              ? "Danh sách gateway, cảm biến và thiết bị chấp hành trong trại."
              : `${visible.length} thiết bị${houseId || status ? " (đã lọc)" : ""} · cập nhật lần hoạt động cuối.`}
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
            <Button
              size="sm"
              onClick={() => {
                setForm((c) => ({
                  ...c,
                  houseId: c.houseId || houseOptions[0]?.id || "",
                }));
                setShowForm((open) => !open);
              }}
              aria-expanded={showForm}
            >
              <Plus className="size-4" aria-hidden />
              Đăng ký thiết bị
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

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-normal/40 bg-normal/10 px-3 py-2 text-sm text-normal"
        >
          <Check className="size-4 shrink-0" aria-hidden />
          <span>{notice}</span>
        </div>
      ) : null}

      {editingDevice ? (
        <Card className="cine-panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Cập nhật thiết bị <span className="font-mono">{editingDevice.deviceCode}</span>
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setEditingDevice(null)}>
              Đóng
            </Button>
          </div>
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={(event) => void handleUpdateDevice(event)}
          >
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Chuồng</span>
              <select
                className={cn(selectClass, "w-full")}
                value={editForm.houseId}
                onChange={(e) => setEditForm((c) => ({ ...c, houseId: e.target.value }))}
              >
                <option value="">Chưa gán chuồng</option>
                {houseOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Giao thức</span>
              <select
                className={cn(selectClass, "w-full")}
                value={editForm.protocol}
                onChange={(e) =>
                  setEditForm((c) => ({ ...c, protocol: e.target.value as DeviceProtocol }))
                }
              >
                {PROTOCOL_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Firmware</span>
              <input
                maxLength={50}
                className={cn(selectClass, "w-full font-mono")}
                value={editForm.firmwareVersion}
                onChange={(e) => setEditForm((c) => ({ ...c, firmwareVersion: e.target.value }))}
                placeholder="1.5.0"
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Trạng thái</span>
              <select
                className={cn(selectClass, "w-full")}
                value={editForm.status}
                onChange={(e) =>
                  setEditForm((c) => ({ ...c, status: e.target.value as DeviceStatus }))
                }
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {DEVICE_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Đang lưu…" : "Lưu cập nhật"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditingDevice(null)}
              >
                Huỷ
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="flex flex-wrap items-end justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-muted-foreground">
            <span className="mb-1 block">Trạng thái</span>
            <select
              className={selectClass}
              value={status}
              onChange={(event) => setStatus(event.target.value as DeviceStatus | "")}
            >
              <option value="">Tất cả</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {DEVICE_STATUS_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            <span className="mb-1 block">Chuồng</span>
            <select
              className={selectClass}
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
          {scopedDevices.length} thiết bị
        </span>
      </Card>

      {showForm ? (
        <Card className="cine-panel p-4">
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={(event) => void handleRegister(event)}
          >
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Chuồng *</span>
              <select
                required
                className={cn(selectClass, "w-full")}
                value={form.houseId}
                onChange={(event) =>
                  setForm((current) => ({ ...current, houseId: event.target.value }))
                }
              >
                <option value="">Chọn chuồng</option>
                {houseOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Mã thiết bị *</span>
              <input
                required
                maxLength={100}
                className={cn(selectClass, "w-full font-mono")}
                value={form.deviceCode}
                onChange={(event) =>
                  setForm((current) => ({ ...current, deviceCode: event.target.value }))
                }
                placeholder="ESP32-A-TEMP-01"
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Loại</span>
              <select
                className={cn(selectClass, "w-full")}
                value={form.deviceType}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    deviceType: event.target.value as DeviceType,
                  }))
                }
              >
                {TYPE_OPTIONS.map((type) => (
                  <option key={type} value={type}>
                    {DEVICE_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">Giao thức</span>
              <select
                className={cn(selectClass, "w-full")}
                value={form.protocol}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    protocol: event.target.value as DeviceProtocol,
                  }))
                }
              >
                {PROTOCOL_OPTIONS.map((protocol) => (
                  <option key={protocol} value={protocol}>
                    {protocol}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Đang lưu…" : "Lưu thiết bị"}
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
          {devices.length === 0
            ? "Chưa có thiết bị nào. Đăng ký gateway hoặc cảm biến IoT để bắt đầu thu thập dữ liệu."
            : "Không có thiết bị khớp bộ lọc. Thử bỏ lọc trạng thái/chuồng."}
        </Card>
      ) : (
        <div key={`devices-${status}-${houseId}`}>
          <div className="glass-surface hidden overflow-x-auto rounded-2xl border md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3">Mã thiết bị</th>
                  <th className="whitespace-nowrap px-4 py-3">Loại</th>
                  <th className="whitespace-nowrap px-4 py-3">Chuồng</th>
                  <th className="whitespace-nowrap px-4 py-3">Giao thức</th>
                  <th className="whitespace-nowrap px-4 py-3">Trạng thái</th>
                  <th className="whitespace-nowrap px-4 py-3">Firmware</th>
                  <th className="whitespace-nowrap px-4 py-3">Hoạt động cuối</th>
                  {canWrite ? <th className="whitespace-nowrap px-4 py-3 text-right">Thao tác</th> : null}
                </tr>
              </thead>
              <tbody className="cine-rows divide-y divide-border">
                {visible.map((device) => (
                  <tr
                    key={device.id}
                    className="transition-colors duration-150 hover:bg-secondary/40"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="flex items-center gap-2 font-mono text-xs">
                        <Cpu className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        {device.deviceCode}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {DEVICE_TYPE_LABELS[device.deviceType]}
                    </td>
                    <td className="px-4 py-3">{houseName(device.houseId)}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                      {device.protocol}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge tone={deviceStatusTone(device.status)}>
                        {DEVICE_STATUS_LABELS[device.status]}
                      </StatusBadge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                      {device.firmwareVersion ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {formatRelative(device.lastSeenAt)}
                    </td>
                    {canWrite ? (
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(device)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline"
                        >
                          <Pencil className="size-3" aria-hidden />
                          Sửa
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="cine-stagger space-y-2 md:hidden">
            {visible.map((device) => (
              <Card key={device.id} className="cine-interactive p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-semibold">{device.deviceCode}</p>
                    <p className="text-xs text-muted-foreground">
                      {DEVICE_TYPE_LABELS[device.deviceType]} · {houseName(device.houseId)} ·{" "}
                      {device.protocol}
                    </p>
                  </div>
                  <StatusBadge tone={deviceStatusTone(device.status)}>
                    {DEVICE_STATUS_LABELS[device.status]}
                  </StatusBadge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Hoạt động cuối: {formatRelative(device.lastSeenAt)}
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
