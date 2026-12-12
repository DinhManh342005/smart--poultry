import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Lock,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { api } from "../api/client";
import {
  acceptRecommendation,
  DEMO_CONTROL_MODES,
  DEMO_CONTROL_POLICIES,
  DEMO_RECOMMENDATIONS,
  fetchControlMode,
  fetchControlPolicies,
  fetchHouseRecommendations,
  recommendationStatus,
  recommendationSummary,
  rejectRecommendation,
  updateControlMode,
  type RecommendationStatus,
} from "../api/control";
import { DEMO_HOUSE_NAMES } from "../api/devices";
import { COMMAND_SOURCE_LABELS, CONTROL_TRIGGER_LABELS } from "../api/labels";
import type {
  ControlDecision,
  ControlMode,
  ControlPolicy,
  House,
  PageResponse,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { controlModeTone } from "../components/badges";
import { StatusBadge, type BadgeTone } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatDate, formatRelative } from "../lib/format";
import { cn } from "../lib/utils";

const selectClass =
  "h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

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

function formatParamValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "—";
  }
  if (typeof value === "number") {
    return value.toLocaleString("vi-VN");
  }
  if (typeof value === "boolean") {
    return value ? "Bật" : "Tắt";
  }
  if (typeof value === "string") {
    return value;
  }
  return JSON.stringify(value);
}

export function ControlPage() {
  const { token, user } = useAuth();
  const isDemo = token === "demo";
  const canManage =
    !isDemo && (user?.roles.some((role) => role === "ADMIN" || role === "FARM_MANAGER") ?? false);

  const [houses, setHouses] = useState<House[]>([]);
  const [houseId, setHouseId] = useState(isDemo ? "h-a" : "");
  const [mode, setMode] = useState<ControlMode | null>(
    isDemo ? (DEMO_CONTROL_MODES["h-a"] ?? null) : null,
  );
  const [policies, setPolicies] = useState<ControlPolicy[]>(
    isDemo ? (DEMO_CONTROL_POLICIES["h-a"] ?? []) : [],
  );
  const [recommendations, setRecommendations] = useState<ControlDecision[]>(
    isDemo ? (DEMO_RECOMMENDATIONS["h-a"] ?? []) : [],
  );

  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(isDemo ? "demo" : null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [updatingMode, setUpdatingMode] = useState(false);
  const [busyRecId, setBusyRecId] = useState<string | null>(null);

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
          setHouseId((current) => current || page.content[0]?.id || "");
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
  }, [isDemo]);

  const queryKey = `${houseId}|${reloadKey}`;
  const loading = !isDemo && Boolean(houseId) && loadedKey !== queryKey;

  useEffect(() => {
    if (isDemo || !houseId) {
      return;
    }
    let cancelled = false;
    Promise.all([
      fetchControlMode(houseId),
      fetchControlPolicies(houseId),
      fetchHouseRecommendations(houseId, 20),
    ])
      .then(([modeRes, policyList, recList]) => {
        if (!cancelled) {
          setMode(modeRes);
          setPolicies(policyList);
          setRecommendations(recList);
          setError(null);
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

  const shownMode = isDemo
    ? (DEMO_CONTROL_MODES[houseId] ?? DEMO_CONTROL_MODES["h-a"] ?? null)
    : mode;
  const shownPolicies = useMemo(
    () => (isDemo ? (DEMO_CONTROL_POLICIES[houseId] ?? []) : policies),
    [isDemo, houseId, policies],
  );
  const shownRecommendations = isDemo ? (DEMO_RECOMMENDATIONS[houseId] ?? []) : recommendations;

  const activePolicyId = useMemo(
    () => shownPolicies.find((policy) => policy.active)?.id,
    [shownPolicies],
  );

  const handleSelectMode = async (nextMode: "MANUAL" | "AI_ASSISTED") => {
    if (!houseId || !canManage) {
      return;
    }
    setUpdatingMode(true);
    setError(null);
    setNotice(null);
    try {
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
    if (!houseId || !canManage || !shownMode) {
      return;
    }
    const safeMode: "MANUAL" | "AI_ASSISTED" =
      shownMode.mode === "AI_ASSISTED" ? "AI_ASSISTED" : "MANUAL";
    setUpdatingMode(true);
    setError(null);
    setNotice(null);
    try {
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

  const handleDecision = async (recommendationId: string, action: "accept" | "reject") => {
    if (!canManage) {
      return;
    }
    setBusyRecId(recommendationId);
    setError(null);
    setNotice(null);
    try {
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

  return (
    <div className="cine-page space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Điều khiển chuồng trại
          </h1>
          <p className="text-sm text-muted-foreground">
            {isDemo
              ? "Đang xem dữ liệu mẫu (mô phỏng) — chế độ chỉ đọc khi không kết nối backend."
              : "Quản lý chế độ vận hành, duyệt đề xuất AI hỗ trợ và xem giới hạn an toàn cứng theo chuồng."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#/reports"
            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold text-primary-text transition-colors hover:bg-secondary"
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

      <div
        role="note"
        className="cine-sheen flex items-start gap-3 rounded-md border border-attention/40 bg-attention/10 px-4 py-3 text-sm text-foreground"
      >
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-attention" aria-hidden />
        <div className="space-y-0.5">
          <p className="font-semibold">Rào chắn an toàn đang bật (DEC-015)</p>
          <p className="text-xs text-muted-foreground">
            Chế độ Tự động (AUTOMATIC) bị khoá cho tới khi chính sách trạng thái an toàn khi mất kết
            nối (safe state) được phê duyệt. AI không bao giờ điều khiển trực tiếp thiết bị; mọi đề
            xuất được duyệt đều qua kiểm tra an toàn và độ tươi dữ liệu cảm biến ở backend.
          </p>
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
          className="rounded-md border border-normal/40 bg-normal/10 px-3 py-2 text-sm text-normal"
        >
          {notice}
        </div>
      ) : null}

      <Card className="flex flex-wrap items-end justify-between gap-3 p-3">
        <label className="text-xs font-semibold text-muted-foreground">
          <span className="mb-1 block">Chọn chuồng</span>
          <select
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
        </label>

        {shownMode ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Hiện tại:</span>
            <StatusBadge tone={controlModeTone(shownMode.mode)}>
              {COMMAND_SOURCE_LABELS[shownMode.mode]}
            </StatusBadge>
            <StatusBadge tone={shownMode.enabled ? "normal" : "critical"}>
              {shownMode.enabled ? "Đang cho phép thực thi" : "Đang tạm dừng"}
            </StatusBadge>
          </div>
        ) : null}
      </Card>

      {!houseId && !isDemo ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Chưa có chuồng nào. Tạo chuồng ở mục Chuồng trại trước khi cấu hình chế độ điều khiển.
        </Card>
      ) : loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Đang tải cấu hình điều khiển…
        </div>
      ) : (
        <>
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

              <Card className="flex flex-col justify-between gap-3 border-dashed p-4 opacity-80">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Lock className="size-4 text-attention" aria-hidden />
                      Tự động
                    </span>
                    <StatusBadge tone="attention">Khoá · DEC-015</StatusBadge>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Bị vô hiệu hoá cho đến khi hoàn thiện và phê duyệt chính sách trạng thái an toàn
                    (safe state) khi mất kết nối.
                  </p>
                </div>
                <Button size="sm" variant="outline" disabled aria-disabled="true">
                  <Lock className="size-3.5" aria-hidden />
                  Không khả dụng
                </Button>
              </Card>
            </div>

            {shownMode?.changedAt ? (
              <p className="text-xs text-muted-foreground">
                Cập nhật chế độ gần nhất: {formatRelative(shownMode.changedAt)} (
                {formatDate(shownMode.changedAt)})
              </p>
            ) : null}
          </section>

          <section className="space-y-3" aria-label="Đề xuất điều khiển">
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
                              title={isDemo ? "Chỉ thao tác khi kết nối backend" : undefined}
                            >
                              <Check className="size-4" aria-hidden />
                              {busyRecId === rec.id ? "Đang xử lý…" : "Chấp nhận"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!canManage || busyRecId === rec.id}
                              onClick={() => void handleDecision(rec.id, "reject")}
                              title={isDemo ? "Chỉ thao tác khi kết nối backend" : undefined}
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

          <section className="space-y-3" aria-label="Chính sách và giới hạn an toàn">
            <h2 className="text-base font-semibold text-foreground">
              Chính sách điều khiển & giới hạn an toàn ({shownPolicies.length})
            </h2>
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
                        <span className="text-xs text-muted-foreground tabular">
                          Cập nhật: {formatDate(policy.updatedAt ?? policy.createdAt)}
                        </span>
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
                                  <dt className="font-mono text-muted-foreground">{key}</dt>
                                  <dd className="text-right font-mono font-semibold text-foreground tabular">
                                    {formatParamValue(value)}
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
                                  <dt className="font-mono text-muted-foreground">{key}</dt>
                                  <dd className="text-right font-mono font-semibold text-foreground tabular">
                                    {formatParamValue(value)}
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
