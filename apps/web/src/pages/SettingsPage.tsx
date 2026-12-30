import { useEffect, useState, type FormEvent } from "react";
import {
  Check,
  Clock,
  FastForward,
  FileSearch,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Unlock,
  UserCog,
  Users,
} from "lucide-react";
import {
  buildDemoSimulationClock,
  fetchSimulationClock,
  updateSimulationClock,
  type SimulationClockState,
} from "../api/simulation";
import {
  createAdminUser,
  DEMO_ADMIN_USERS,
  DEMO_AUDIT_LOGS,
  fetchAdminUsers,
  fetchAuditLogs,
  fetchMyProfile,
  updateAdminUser,
  updateAdminUserStatus,
  updateMyProfile,
} from "../api/admin";
import { DEMO_HOUSE_NAMES } from "../api/devices";
import { AUDIT_ACTOR_LABELS, AUDIT_OUTCOME_LABELS, ROLE_LABELS } from "../api/labels";
import type { AuditLogEntry, AuditOutcome, RoleCode, UserProfile } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { SlidingTabs } from "../components/SlidingTabs";
import { StatusBadge, type BadgeTone } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatDate, formatRelative } from "../lib/format";
import { cn } from "../lib/utils";

type SettingsTab = "profile" | "users" | "audit";

const ALL_ROLES: RoleCode[] = ["ADMIN", "FARM_MANAGER", "STAFF"];

const inputClass =
  "h-9 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground placeholder:text-muted-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

const AUDIT_ACTION_LABELS: Record<string, string> = {
  UPSERT_THRESHOLDS: "Cập nhật ngưỡng cảnh báo",
  CREATE_DEVICE_COMMAND: "Gửi lệnh điều khiển thiết bị",
  COMPLETE_VISION_JOB: "Hoàn tất phân tích AI Vision",
  UPDATE_CONTROL_MODE_AUTOMATIC: "Đổi chế độ sang Tự động",
  UPDATE_CONTROL_MODE: "Cập nhật chế độ điều khiển",
};

const AUDIT_RESOURCE_LABELS: Record<string, string> = {
  HOUSE_THRESHOLD: "Ngưỡng chuồng",
  DEVICE_COMMAND: "Lệnh thiết bị",
  ANALYSIS_JOB: "Lượt phân tích AI",
  CONTROL_MODE: "Chế độ điều khiển",
};

function labelHouseId(houseId: string): string {
  return DEMO_HOUSE_NAMES[houseId] ?? houseId;
}

function labelAuditAction(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

function labelAuditResource(resourceType: string): string {
  return AUDIT_RESOURCE_LABELS[resourceType] ?? resourceType;
}

let settingsUidSeq = 0;
function makeSettingsUid(prefix: string): string {
  settingsUidSeq += 1;
  return `${prefix}-${new Date().toISOString()}-${settingsUidSeq}`;
}

function outcomeTone(outcome: AuditOutcome): BadgeTone {
  if (outcome === "SUCCESS") return "normal";
  if (outcome === "DENIED") return "attention";
  return "critical";
}

export function SettingsPage() {
  const { user, isDemo } = useAuth();
  const isAdmin = isDemo || (user?.roles.includes("ADMIN") ?? false);
  const canControlClock =
    isDemo ||
    (user?.roles.includes("ADMIN") ?? false) ||
    (user?.roles.includes("FARM_MANAGER") ?? false);

  const [tab, setTab] = useState<SettingsTab>("profile");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Đồng hồ mô phỏng (/simulation/clock) — cho phép Admin / Quản lý tua ngày nuôi khi demo
  const [simClock, setSimClock] = useState<SimulationClockState | null>(() =>
    isDemo ? buildDemoSimulationClock(0, "REALTIME") : null,
  );
  const [busyClock, setBusyClock] = useState(false);

  // Tab 1: My Profile (/users/me)
  const [profile, setProfile] = useState<UserProfile | null>(() =>
    isDemo ? (DEMO_ADMIN_USERS[0] ?? null) : null,
  );
  const [loadingProfile, setLoadingProfile] = useState(!isDemo);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState(() => ({
    fullName: isDemo ? (DEMO_ADMIN_USERS[0]?.fullName ?? "") : "",
    email: isDemo ? (DEMO_ADMIN_USERS[0]?.email ?? "") : "",
    phone: isDemo ? (DEMO_ADMIN_USERS[0]?.phone ?? "") : "",
  }));

  // Tab 2: Admin Users (/admin/users)
  const [users, setUsers] = useState<UserProfile[]>(() =>
    isDemo ? DEMO_ADMIN_USERS.map((u) => ({ ...u })) : [],
  );
  const [usersReloadKey, setUsersReloadKey] = useState(0);
  const [loadedUsersKey, setLoadedUsersKey] = useState<string | null>(isDemo ? "demo" : null);
  const loadingUsers =
    !isDemo && isAdmin && tab === "users" && loadedUsersKey !== String(usersReloadKey);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [newUserForm, setNewUserForm] = useState({
    username: "",
    email: "",
    password: "",
    fullName: "",
    phone: "",
    roles: ["STAFF"] as RoleCode[],
  });

  // Tab 3: Audit Logs (/admin/audit-logs)
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    isDemo ? DEMO_AUDIT_LOGS.map((a) => ({ ...a })) : [],
  );
  const [auditResourceFilter, setAuditResourceFilter] = useState("");
  const [auditActionFilter, setAuditActionFilter] = useState("");
  const [auditReloadKey, setAuditReloadKey] = useState(0);
  const [loadedAuditKey, setLoadedAuditKey] = useState<string | null>(isDemo ? "demo" : null);
  const auditQueryKey = `${auditResourceFilter.trim()}|${auditActionFilter.trim()}|${auditReloadKey}`;
  const loadingAudit = !isDemo && isAdmin && tab === "audit" && loadedAuditKey !== auditQueryKey;

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    fetchMyProfile()
      .then((me) => {
        if (cancelled) return;
        setProfile(me);
        setProfileForm({
          fullName: me.fullName ?? "",
          email: me.email ?? "",
          phone: me.phone ?? "",
        });
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được hồ sơ cá nhân");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProfile(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo]);

  useEffect(() => {
    if (isDemo || !isAdmin || tab !== "users") return;
    let cancelled = false;
    fetchAdminUsers(0, 50)
      .then((page) => {
        if (!cancelled) {
          setUsers(page.content);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách người dùng");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedUsersKey(String(usersReloadKey));
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, isAdmin, tab, usersReloadKey]);

  useEffect(() => {
    if (isDemo || !isAdmin || tab !== "audit") return;
    let cancelled = false;
    fetchAuditLogs({
      ...(auditResourceFilter.trim() ? { resourceType: auditResourceFilter.trim() } : {}),
      ...(auditActionFilter.trim() ? { action: auditActionFilter.trim() } : {}),
      page: 0,
      size: 40,
    })
      .then((page) => {
        if (!cancelled) {
          setAuditLogs(page.content);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được nhật ký kiểm toán");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedAuditKey(auditQueryKey);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, isAdmin, tab, auditResourceFilter, auditActionFilter, auditQueryKey]);

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    fetchSimulationClock()
      .then((clock) => {
        if (!cancelled) setSimClock(clock);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isDemo]);

  const handleClockUpdate = async (patch: {
    mode: "REALTIME" | "SIMULATED";
    advanceDays?: number;
    advanceMinutes?: number;
  }) => {
    setBusyClock(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        if (patch.mode === "REALTIME") {
          setSimClock(buildDemoSimulationClock(0, "REALTIME"));
          setNotice("Đã trả đồng hồ mô phỏng về thời gian thực (Demo).");
        } else {
          const deltaSeconds =
            (patch.advanceDays ?? 0) * 86_400 + (patch.advanceMinutes ?? 0) * 60;
          const nextOffset = (simClock?.offsetSeconds ?? 0) + deltaSeconds;
          setSimClock(buildDemoSimulationClock(nextOffset, "SIMULATED"));
          setNotice(
            deltaSeconds > 0
              ? `Đã tua đồng hồ mô phỏng thêm ${patch.advanceDays ? `${patch.advanceDays} ngày` : `${Math.round((patch.advanceMinutes ?? 0) / 60)} giờ`} (Demo).`
              : "Đã chuyển sang chế độ đồng hồ mô phỏng (Demo).",
          );
        }
        return;
      }
      const updated = await updateSimulationClock(patch);
      setSimClock(updated);
      setNotice(
        updated.mode === "REALTIME"
          ? "Đã khôi phục đồng hồ hệ thống về thời gian thực."
          : `Đồng hồ mô phỏng đang ở ngày ${updated.simulationDate}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được đồng hồ mô phỏng");
    } finally {
      setBusyClock(false);
    }
  };

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo && profile) {
        const updated: UserProfile = {
          ...profile,
          ...(profileForm.fullName.trim() ? { fullName: profileForm.fullName.trim() } : {}),
          ...(profileForm.email.trim() ? { email: profileForm.email.trim() } : {}),
          ...(profileForm.phone.trim() ? { phone: profileForm.phone.trim() } : {}),
        };
        setProfile(updated);
        setNotice("Đã cập nhật hồ sơ cá nhân (dữ liệu mẫu Demo).");
        return;
      }
      const updated = await updateMyProfile({
        ...(profileForm.fullName.trim() ? { fullName: profileForm.fullName.trim() } : {}),
        ...(profileForm.email.trim() ? { email: profileForm.email.trim() } : {}),
        ...(profileForm.phone.trim() ? { phone: profileForm.phone.trim() } : {}),
      });
      setProfile(updated);
      setNotice("Đã lưu thông tin hồ sơ cá nhân.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được hồ sơ cá nhân");
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleNewUserRole = (role: RoleCode) => {
    setNewUserForm((prev) => {
      const exists = prev.roles.includes(role);
      if (exists && prev.roles.length === 1) return prev;
      return {
        ...prev,
        roles: exists ? prev.roles.filter((r) => r !== role) : [...prev.roles, role],
      };
    });
  };

  const handleCreateUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newUserForm.password.length < 8) {
      setError("Mật khẩu khởi tạo phải có ít nhất 8 ký tự.");
      return;
    }
    setSavingUser(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        const created: UserProfile = {
          id: makeSettingsUid("demo-u"),
          username: newUserForm.username.trim(),
          email: newUserForm.email.trim(),
          ...(newUserForm.fullName.trim() ? { fullName: newUserForm.fullName.trim() } : {}),
          ...(newUserForm.phone.trim() ? { phone: newUserForm.phone.trim() } : {}),
          isActive: true,
          isLocked: false,
          roles: newUserForm.roles,
          createdAt: new Date().toISOString(),
        };
        setUsers((prev) => [created, ...prev]);
        setShowCreateUser(false);
        setNewUserForm({
          username: "",
          email: "",
          password: "",
          fullName: "",
          phone: "",
          roles: ["STAFF"],
        });
        setNotice("Đã tạo tài khoản người dùng mới (dữ liệu mẫu Demo).");
        return;
      }

      await createAdminUser({
        username: newUserForm.username.trim(),
        email: newUserForm.email.trim(),
        password: newUserForm.password,
        ...(newUserForm.fullName.trim() ? { fullName: newUserForm.fullName.trim() } : {}),
        ...(newUserForm.phone.trim() ? { phone: newUserForm.phone.trim() } : {}),
        roles: newUserForm.roles,
      });
      setShowCreateUser(false);
      setNewUserForm({
        username: "",
        email: "",
        password: "",
        fullName: "",
        phone: "",
        roles: ["STAFF"],
      });
      setNotice("Đã tạo tài khoản người dùng mới.");
      setUsersReloadKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tạo tài khoản người dùng thất bại");
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleStatus = async (
    target: UserProfile,
    patch: { isActive?: boolean; isLocked?: boolean },
  ) => {
    setBusyUserId(target.id);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, ...patch } : u)));
        setNotice(`Đã cập nhật trạng thái tài khoản ${target.username} (Demo).`);
        return;
      }
      const updated = await updateAdminUserStatus(target.id, patch);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setNotice(`Đã cập nhật trạng thái tài khoản ${updated.username}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đổi được trạng thái người dùng");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCycleRole = async (target: UserProfile, nextRole: RoleCode) => {
    setBusyUserId(target.id);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, roles: [nextRole] } : u)));
        setNotice(`Đã đổi vai trò ${target.username} sang ${ROLE_LABELS[nextRole]} (Demo).`);
        return;
      }
      const updated = await updateAdminUser(target.id, { roles: [nextRole] });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setNotice(`Đã cập nhật vai trò của ${updated.username}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được vai trò người dùng");
    } finally {
      setBusyUserId(null);
    }
  };

  const visibleAudits = isDemo
    ? auditLogs.filter((entry) => {
        const resQ = auditResourceFilter.trim().toLowerCase();
        if (resQ) {
          const hay = `${entry.resourceType} ${labelAuditResource(entry.resourceType)}`.toLowerCase();
          if (!hay.includes(resQ)) return false;
        }
        const actQ = auditActionFilter.trim().toLowerCase();
        if (actQ) {
          const hay = `${entry.action} ${labelAuditAction(entry.action)}`.toLowerCase();
          if (!hay.includes(actQ)) return false;
        }
        return true;
      })
    : auditLogs;

  const tabItems = [
    { value: "profile" as const, label: "Hồ sơ cá nhân", icon: UserCog },
    ...(isAdmin
      ? [
          { value: "users" as const, label: "Quản lý người dùng", icon: Users },
          { value: "audit" as const, label: "Nhật ký kiểm toán", icon: FileSearch },
        ]
      : []),
  ];

  return (
    <div className="cine-page space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Hồ sơ & Quản trị hệ thống
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAdmin
              ? "Quản lý thông tin tài khoản cá nhân, phân quyền nhân sự và truy vết nhật ký kiểm toán."
              : "Xem và cập nhật thông tin liên hệ tài khoản cá nhân của bạn."}
          </p>
        </div>
        <SlidingTabs
          ariaLabel="Phân hệ Hồ sơ & Quản trị"
          value={tab}
          onChange={setTab}
          items={tabItems}
        />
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

      {tab === "profile" ? (
        <div className="cine-panel grid gap-4 lg:grid-cols-[1.45fr_1fr]">
          <Card className="p-5">
            {loadingProfile ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Spinner />
                Đang tải thông tin hồ sơ…
              </div>
            ) : (
              <form className="space-y-4" onSubmit={(e) => void handleSaveProfile(e)}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div>
                    <div className="text-base font-bold text-foreground">
                      {profile?.fullName || profile?.username || user?.username || "—"}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      Tài khoản:{" "}
                      <span className="font-mono text-foreground">
                        {isDemo && user?.username
                          ? user.username
                          : (profile?.username ?? user?.username ?? "—")}
                      </span>
                      {" · "}Đăng nhập gần nhất:{" "}
                      {profile?.lastLoginAt ? formatDate(profile.lastLoginAt) : "Phiên hiện tại"}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(profile?.roles ?? user?.roles ?? []).map((role) => (
                      <StatusBadge key={role} tone="default">
                        <Shield className="size-3" aria-hidden />
                        {ROLE_LABELS[role]}
                      </StatusBadge>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-muted-foreground sm:col-span-2">
                    <span className="mb-1 block">Họ và tên</span>
                    <input
                      maxLength={255}
                      className={cn(inputClass, "w-full")}
                      value={profileForm.fullName}
                      onChange={(e) => setProfileForm((c) => ({ ...c, fullName: e.target.value }))}
                      placeholder="Nguyễn Văn A"
                    />
                  </label>
                  <label className="text-xs font-semibold text-muted-foreground">
                    <span className="mb-1 block">Email liên hệ</span>
                    <input
                      type="email"
                      maxLength={255}
                      className={cn(inputClass, "w-full")}
                      value={profileForm.email}
                      onChange={(e) => setProfileForm((c) => ({ ...c, email: e.target.value }))}
                      placeholder="user@smartpoultry.vn"
                    />
                  </label>
                  <label className="text-xs font-semibold text-muted-foreground">
                    <span className="mb-1 block">Số điện thoại</span>
                    <input
                      maxLength={50}
                      className={cn(inputClass, "w-full")}
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((c) => ({ ...c, phone: e.target.value }))}
                      placeholder="0908 xxx xxx"
                    />
                  </label>
                </div>

                <div className="flex justify-end border-t border-border/60 pt-3">
                  <Button type="submit" size="sm" disabled={savingProfile}>
                    {savingProfile ? "Đang lưu…" : "Lưu hồ sơ cá nhân"}
                  </Button>
                </div>
              </form>
            )}
          </Card>

          <Card className="flex flex-col justify-between gap-4 p-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Shield className="size-4 text-primary-text" aria-hidden />
                <h2 className="text-sm font-semibold text-foreground">Phạm vi quyền & Chuồng phụ trách</h2>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {isAdmin
                  ? "Tài khoản có quyền quản trị toàn bộ trang trại, cấu hình ngưỡng, điều khiển thiết bị và quản lý nhân sự."
                  : "Quyền thao tác và giám sát được áp dụng theo vai trò và danh sách chuồng được phân công."}
              </p>
              <div className="space-y-2 border-t border-border/60 pt-3">
                <div className="text-xs font-semibold text-muted-foreground">
                  Chuồng được gán
                </div>
                {profile?.houseAssignments && profile.houseAssignments.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.houseAssignments.map((hid) => (
                      <StatusBadge key={hid} tone="secondary">
                        {labelHouseId(hid)}
                      </StatusBadge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {isAdmin ? "Toàn trang trại" : "Chưa gán chuồng cụ thể"}
                  </p>
                )}
              </div>
            </div>
            <div className="border-t border-border/60 pt-3 text-xs text-muted-foreground">
              Phiên làm việc: <span className="font-medium text-foreground">{isDemo ? "Chế độ Demo mô phỏng" : "Kết nối máy chủ trực tiếp"}</span>
            </div>
          </Card>

          {simClock ? (
            <Card className="p-5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="glass-medallion h-9 w-9 shrink-0 text-primary-text">
                    <Clock className="size-4" aria-hidden />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-foreground">
                      Đồng hồ mô phỏng hệ thống (Simulation Clock)
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Điều chỉnh mốc thời gian hệ thống để kiểm thử giai đoạn lứa nuôi, lịch vắc-xin
                      và kịch bản cảnh báo.
                    </p>
                  </div>
                </div>
                <StatusBadge tone={simClock.simulated ? "attention" : "normal"}>
                  {simClock.simulated ? "Đang mô phỏng" : "Thời gian thực"}
                </StatusBadge>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <div className="text-muted-foreground">
                    Mốc thời gian hiện hành:{" "}
                    <span className="font-mono text-sm font-bold text-foreground tabular">
                      {formatDate(simClock.currentTime)}
                    </span>
                  </div>
                  <div className="text-muted-foreground tabular">
                    Ngày mô phỏng: <span className="font-mono text-foreground">{simClock.simulationDate}</span>
                    {simClock.offsetSeconds !== 0
                      ? ` · Lệch +${Math.round(simClock.offsetSeconds / 3600)} giờ so với thực tế`
                      : " · Khớp thời gian thực"}
                  </div>
                </div>

                {canControlClock ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyClock}
                      onClick={() =>
                        void handleClockUpdate({ mode: "SIMULATED", advanceMinutes: 360 })
                      }
                    >
                      <FastForward className="size-3.5" aria-hidden />
                      +6 giờ
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyClock}
                      onClick={() => void handleClockUpdate({ mode: "SIMULATED", advanceDays: 1 })}
                    >
                      <FastForward className="size-3.5" aria-hidden />
                      +1 ngày
                    </Button>
                    <Button
                      size="sm"
                      disabled={busyClock}
                      onClick={() => void handleClockUpdate({ mode: "SIMULATED", advanceDays: 7 })}
                    >
                      <FastForward className="size-3.5" aria-hidden />
                      +7 ngày
                    </Button>
                    {simClock.simulated ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyClock}
                        onClick={() => void handleClockUpdate({ mode: "REALTIME" })}
                      >
                        <RotateCcw className="size-3.5" aria-hidden />
                        Về thời gian thực
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </Card>
          ) : null}
        </div>
      ) : tab === "users" && isAdmin ? (
        <div key="admin-users" className="cine-panel space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">
              Tài khoản nhân sự ({users.length})
            </h2>
            <div className="flex items-center gap-2">
              {!isDemo ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={loadingUsers}
                  onClick={() => setUsersReloadKey((k) => k + 1)}
                >
                  <RefreshCw className={cn("size-4", loadingUsers && "animate-spin")} aria-hidden />
                  Làm mới
                </Button>
              ) : null}
              <Button size="sm" onClick={() => setShowCreateUser((v) => !v)}>
                <Plus className="size-4" aria-hidden />
                Tạo người dùng
              </Button>
            </div>
          </div>

          {showCreateUser ? (
            <Card className="cine-panel p-4">
              <form
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                onSubmit={(e) => void handleCreateUser(e)}
              >
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Tên đăng nhập *</span>
                  <input
                    required
                    minLength={3}
                    maxLength={100}
                    className={cn(inputClass, "w-full font-mono")}
                    value={newUserForm.username}
                    onChange={(e) => setNewUserForm((c) => ({ ...c, username: e.target.value }))}
                    placeholder="kythuat_ca2"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Email *</span>
                  <input
                    required
                    type="email"
                    maxLength={255}
                    className={cn(inputClass, "w-full")}
                    value={newUserForm.email}
                    onChange={(e) => setNewUserForm((c) => ({ ...c, email: e.target.value }))}
                    placeholder="ca2@smartpoultry.vn"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Mật khẩu khởi tạo (≥ 8 ký tự) *</span>
                  <input
                    required
                    type="password"
                    minLength={8}
                    maxLength={100}
                    className={cn(inputClass, "w-full")}
                    value={newUserForm.password}
                    onChange={(e) => setNewUserForm((c) => ({ ...c, password: e.target.value }))}
                    placeholder="••••••••"
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Họ và tên</span>
                  <input
                    maxLength={255}
                    className={cn(inputClass, "w-full")}
                    value={newUserForm.fullName}
                    onChange={(e) => setNewUserForm((c) => ({ ...c, fullName: e.target.value }))}
                  />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1 block">Số điện thoại</span>
                  <input
                    maxLength={50}
                    className={cn(inputClass, "w-full")}
                    value={newUserForm.phone}
                    onChange={(e) => setNewUserForm((c) => ({ ...c, phone: e.target.value }))}
                  />
                </label>
                <div className="text-xs font-semibold text-muted-foreground">
                  <span className="mb-1.5 block">Vai trò *</span>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_ROLES.map((role) => {
                      const active = newUserForm.roles.includes(role);
                      return (
                        <button
                          key={role}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleNewUserRole(role)}
                          className={cn(
                            "rounded-md border px-2.5 py-1 text-xs font-medium",
                            active
                              ? "border-primary/60 bg-primary/15 text-primary-text"
                              : "border-border bg-background/70 text-muted-foreground",
                          )}
                        >
                          {ROLE_LABELS[role]}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
                  <Button type="submit" size="sm" disabled={savingUser}>
                    {savingUser ? "Đang tạo…" : "Lưu tài khoản"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowCreateUser(false)}
                  >
                    Huỷ
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {loadingUsers ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              Đang tải danh sách người dùng…
            </div>
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border/70 bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3">Tài khoản</th>
                    <th className="whitespace-nowrap px-4 py-3">Họ tên & Liên hệ</th>
                    <th className="whitespace-nowrap px-4 py-3">Vai trò</th>
                    <th className="whitespace-nowrap px-4 py-3">Trạng thái</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {users.map((item) => {
                    const busy = busyUserId === item.id;
                    const primaryRole = item.roles[0] ?? "STAFF";
                    return (
                      <tr key={item.id} className="hover:bg-secondary/35">
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="font-mono text-xs font-bold text-foreground">
                            {item.username}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {item.lastLoginAt
                              ? `Đăng nhập ${formatRelative(item.lastLoginAt)}`
                              : "Chưa đăng nhập"}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground">{item.fullName ?? "—"}</div>
                          <div className="text-xs text-muted-foreground">{item.email ?? "—"}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <select
                            aria-label={`Vai trò của ${item.username}`}
                            disabled={busy}
                            value={primaryRole}
                            onChange={(e) => void handleCycleRole(item, e.target.value as RoleCode)}
                            className="h-8 rounded-xl border border-input bg-card/70 px-2.5 text-xs text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                          >
                            {ALL_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <StatusBadge tone={item.isActive ? "normal" : "secondary"}>
                              {item.isActive ? "Đang hoạt động" : "Ngưng kích hoạt"}
                            </StatusBadge>
                            {item.isLocked ? (
                              <StatusBadge tone="critical">Đang khoá</StatusBadge>
                            ) : null}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                void handleToggleStatus(item, { isLocked: !item.isLocked })
                              }
                            >
                              {item.isLocked ? (
                                <>
                                  <Unlock className="size-3.5" aria-hidden />
                                  Mở khoá
                                </>
                              ) : (
                                <>
                                  <Lock className="size-3.5" aria-hidden />
                                  Khoá
                                </>
                              )}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className={cn(
                                item.isActive && "hover:border-critical/50 hover:text-critical",
                              )}
                              disabled={busy}
                              onClick={() =>
                                void handleToggleStatus(item, { isActive: !item.isActive })
                              }
                            >
                              {item.isActive ? "Vô hiệu" : "Kích hoạt"}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      ) : (
        <div key="admin-audit" className="cine-panel space-y-4">
          <Card className="flex flex-wrap items-center justify-between gap-2 p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label="Lọc theo loại tài nguyên"
                placeholder="Lọc loại tài nguyên (vd. Lệnh thiết bị)…"
                className={cn(inputClass, "w-72 text-xs")}
                value={auditResourceFilter}
                onChange={(e) => setAuditResourceFilter(e.target.value)}
              />
              <input
                aria-label="Lọc theo hành động"
                placeholder="Lọc hành động (vd. Cập nhật)…"
                className={cn(inputClass, "w-60 text-xs")}
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground tabular">
                {visibleAudits.length} bản ghi
              </span>
              {!isDemo ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={loadingAudit}
                  onClick={() => setAuditReloadKey((k) => k + 1)}
                >
                  <RefreshCw className={cn("size-4", loadingAudit && "animate-spin")} aria-hidden />
                  Làm mới
                </Button>
              ) : null}
            </div>
          </Card>

          {loadingAudit ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              Đang tải nhật ký kiểm toán…
            </div>
          ) : visibleAudits.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chưa có bản ghi kiểm toán khớp bộ lọc.
            </Card>
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border/70 bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3">Thời điểm</th>
                    <th className="whitespace-nowrap px-4 py-3">Tác nhân</th>
                    <th className="whitespace-nowrap px-4 py-3">Hành động</th>
                    <th className="whitespace-nowrap px-4 py-3">Tài nguyên</th>
                    <th className="whitespace-nowrap px-4 py-3">Kết quả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {visibleAudits.map((entry) => (
                    <tr key={entry.id} className="hover:bg-secondary/35">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground tabular">
                        {formatDate(entry.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        <span className="font-semibold text-foreground">
                          {AUDIT_ACTOR_LABELS[entry.actorType]}
                        </span>
                        {entry.actorId ? (
                          <span className="block font-mono text-muted-foreground">
                            {entry.actorId}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-semibold text-foreground">
                          {labelAuditAction(entry.action)}
                        </span>
                        {entry.errorMessage ? (
                          <span className="mt-0.5 block text-critical">{entry.errorMessage}</span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {labelAuditResource(entry.resourceType)}
                        </span>
                        {entry.resourceId ? ` · ${labelHouseId(entry.resourceId)}` : ""}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge tone={outcomeTone(entry.outcome)}>
                          {AUDIT_OUTCOME_LABELS[entry.outcome]}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
