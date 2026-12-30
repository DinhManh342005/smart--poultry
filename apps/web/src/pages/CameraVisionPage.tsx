import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  Eye,
  FileImage,
  FileVideo,
  Info,
  Layers,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import { DEMO_HOUSE_NAMES } from "../api/devices";
import { fetchHouses } from "../api/farms";
import {
  ANALYSIS_STATUS_LABELS,
  ANALYSIS_TASK_LABELS,
  MEDIA_SOURCE_LABELS,
  MEDIA_UPLOAD_STATUS_LABELS,
} from "../api/labels";
import {
  completeMediaUpload,
  createMediaAnalysisJob,
  DEMO_ANALYSIS_JOBS,
  DEMO_MEDIA_FILES,
  DEMO_VISION_PAYLOADS,
  fetchAnalysisJobResult,
  fetchMediaContentBlob,
  fetchMediaList,
  isMediaReady,
  parseVisionResult,
  uploadMediaFile,
  waitForAnalysisJob,
  type ParsedVisionDetection,
} from "../api/media";
import type {
  AnalysisJob,
  AnalysisTaskType,
  House,
  MediaFile,
  MediaSourceType,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { AnimatedProgressBar, SmoothNumber } from "../components/MotionPrimitives";
import { StatusBadge, type BadgeTone } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatDate, formatRelative } from "../lib/format";
import { useMotionPreference } from "../lib/motion";
import { cn } from "../lib/utils";

const TASK_OPTIONS: AnalysisTaskType[] = ["DETECTION", "COUNTING", "BEHAVIOR"];
const SOURCE_OPTIONS: MediaSourceType[] = ["USER_UPLOAD", "REAL_OBSERVATION", "PUBLIC_DATASET"];

const inputClass =
  "h-9 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

let localUidSeq = 0;
function makeVisionUid(prefix: string): string {
  localUidSeq += 1;
  return `${prefix}-${new Date().toISOString()}-${localUidSeq}`;
}

function jobStatusTone(status: AnalysisJob["status"]): BadgeTone {
  if (status === "SUCCEEDED" || status === "COMPLETED") return "normal";
  if (status === "FAILED") return "critical";
  if (status === "RUNNING" || status === "QUEUED" || status === "PENDING") return "attention";
  return "secondary";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDurationClock(totalSec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSec) ? totalSec : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

function formatCaptureClock(iso?: string): string {
  if (!iso) return "--:--:--";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--:--";
  return d.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function cameraCodeForHouse(houseId: string | undefined, houses: House[], isDemo: boolean): string {
  if (!houseId) return "CAM-01";
  if (isDemo) {
    const suffix = houseId.replace(/^h-/i, "").toUpperCase();
    return suffix ? `CAM-${suffix}-01` : "CAM-01";
  }
  const found = houses.find((h) => h.id === houseId);
  if (found?.code) {
    const clean = found.code.replace(/[^a-zA-Z0-9]+/g, "").toUpperCase();
    return clean ? `CAM-${clean}-01` : "CAM-01";
  }
  return "CAM-01";
}

function uploadStatusTone(status?: MediaFile["status"]): BadgeTone {
  if (status === "FAILED") return "critical";
  if (status === "PENDING") return "attention";
  return "normal";
}

export function CameraVisionPage() {
  const { isDemo, isStaffOnly, canAccessHouse } = useAuth();
  const { reduced } = useMotionPreference();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const blobUrlMapRef = useRef<Record<string, string>>({});

  const [houses, setHouses] = useState<House[]>([]);
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>(() =>
    isDemo ? DEMO_MEDIA_FILES.map((m) => ({ ...m })) : [],
  );
  const [selectedMediaId, setSelectedMediaId] = useState<string>(
    isDemo ? (DEMO_MEDIA_FILES[0]?.id ?? "") : "",
  );
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});

  // Upload & task options
  const [uploadHouseId, setUploadHouseId] = useState<string>(isDemo ? "h-a" : "");
  const [uploadSourceType, setUploadSourceType] = useState<MediaSourceType>("USER_UPLOAD");
  const [taskType, setTaskType] = useState<AnalysisTaskType>("DETECTION");
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.25);

  // Overlay toggles & 2-way region hover highlight
  const [showBoxes, setShowBoxes] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [showClusters, setShowClusters] = useState(true);
  const [hoveredZoneIdx, setHoveredZoneIdx] = useState<number | null>(null);
  const [demoVideoPlaying, setDemoVideoPlaying] = useState(true);
  const [videoSecByMedia, setVideoSecByMedia] = useState<Record<string, number>>({});

  // Jobs & parsed results by mediaId
  const [jobsByMedia, setJobsByMedia] = useState<Record<string, AnalysisJob>>(() =>
    isDemo ? { ...DEMO_ANALYSIS_JOBS } : {},
  );
  const [payloadsByMedia, setPayloadsByMedia] = useState<Record<string, Record<string, unknown>>>(
    () => (isDemo ? { ...DEMO_VISION_PAYLOADS } : {}),
  );

  const [loadingMedia, setLoadingMedia] = useState(!isDemo);
  const [uploading, setUploading] = useState(false);
  const [completingMediaId, setCompletingMediaId] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const mapSnapshot = blobUrlMapRef.current;
    return () => {
      Object.values(mapSnapshot).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const ensureLivePreview = useCallback(
    (media: MediaFile) => {
      if (isDemo || blobUrlMapRef.current[media.id] || !isMediaReady(media)) return;
      fetchMediaContentBlob(media.id)
        .then((blob) => {
          const objectUrl = URL.createObjectURL(blob);
          blobUrlMapRef.current[media.id] = objectUrl;
          setPreviewUrls((prev) => ({ ...prev, [media.id]: objectUrl }));
        })
        .catch(() => undefined);
    },
    [isDemo],
  );

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    Promise.all([
      fetchMediaList({ page: 0, size: 30 }),
      fetchHouses({ page: 0, size: 100 }).catch(() => [] as House[]),
    ])
      .then(([mediaPage, houseList]) => {
        if (cancelled) return;
        const scopedHouses = isStaffOnly
          ? houseList.filter((h) => canAccessHouse(h.id))
          : houseList;
        const scopedMedia = isStaffOnly
          ? mediaPage.content.filter((item) => !item.houseId || canAccessHouse(item.houseId))
          : mediaPage.content;
        setMediaFiles(scopedMedia);
        setHouses(scopedHouses);
        setUploadHouseId((prev) =>
          scopedHouses.some((h) => h.id === prev) ? prev : (scopedHouses[0]?.id ?? ""),
        );
        const preferred = scopedMedia.find((item) => isMediaReady(item)) ?? scopedMedia[0];
        if (preferred) {
          setSelectedMediaId((prev) => {
            const target = scopedMedia.find((item) => item.id === prev) ?? preferred;
            ensureLivePreview(target);
            return target.id;
          });
        }
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách media camera");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMedia(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, reloadKey, ensureLivePreview, isStaffOnly, canAccessHouse]);

  const houseOptions = useMemo(() => {
    if (isDemo) {
      return Object.entries(DEMO_HOUSE_NAMES).map(([id, name]) => ({ id, name }));
    }
    return houses.map((h) => ({ id: h.id, name: h.name }));
  }, [houses, isDemo]);

  const houseLabel = (id?: string) => {
    if (!id) return "Chưa gắn chuồng";
    if (isDemo) return DEMO_HOUSE_NAMES[id] ?? id;
    return houses.find((h) => h.id === id)?.name ?? id;
  };

  const selectedMedia = mediaFiles.find((m) => m.id === selectedMediaId) ?? mediaFiles[0] ?? null;
  const selectedMediaReady = isMediaReady(selectedMedia);
  const canOperateSelectedHouse = !selectedMedia?.houseId || canAccessHouse(selectedMedia.houseId);
  const canUpload = !isStaffOnly || houseOptions.length > 0;
  const activeJob = selectedMedia ? (jobsByMedia[selectedMedia.id] ?? null) : null;
  const activePayload = selectedMedia ? (payloadsByMedia[selectedMedia.id] ?? null) : null;
  const parsed = useMemo(() => parseVisionResult(activePayload), [activePayload]);
  const activePreviewUrl = selectedMedia ? previewUrls[selectedMedia.id] : undefined;
  const isSyntheticDemoVideo = Boolean(
    isDemo && selectedMedia && selectedMedia.mediaType === "VIDEO" && !activePreviewUrl,
  );
  const videoDurationSec = Math.max(1, Number(selectedMedia?.durationSeconds ?? 30) || 30);
  const currentVideoSec = selectedMedia ? (videoSecByMedia[selectedMedia.id] ?? 0) : 0;
  const activeCamCode = cameraCodeForHouse(selectedMedia?.houseId, houses, isDemo);

  useEffect(() => {
    if (!isSyntheticDemoVideo || !demoVideoPlaying || !selectedMedia) return;
    const mediaId = selectedMedia.id;
    const timer = window.setInterval(() => {
      setVideoSecByMedia((prev) => ({
        ...prev,
        [mediaId]: ((prev[mediaId] ?? 0) + 1) % (videoDurationSec + 1),
      }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isSyntheticDemoVideo, demoVideoPlaying, selectedMedia, videoDurationSec]);

  const handleSelectMedia = (media: MediaFile) => {
    setSelectedMediaId(media.id);
    setNotice(null);
    ensureLivePreview(media);
  };

  const handleCompletePendingMedia = async (media: MediaFile) => {
    if (isDemo) return;
    setCompletingMediaId(media.id);
    setError(null);
    setNotice(null);
    try {
      const completed = await completeMediaUpload(media.id);
      setMediaFiles((prev) => prev.map((item) => (item.id === completed.id ? completed : item)));
      if (isMediaReady(completed)) {
        ensureLivePreview(completed);
        setNotice(`Tệp ${completed.originalFilename} đã xác nhận sẵn sàng.`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không xác nhận được tệp trên bộ lưu trữ — có thể quá trình tải lên trước đó chưa hoàn tất.",
      );
    } finally {
      setCompletingMediaId(null);
    }
  };

  const runAnalysisForMedia = async (media: MediaFile) => {
    if (!isMediaReady(media)) {
      setError(
        "Tệp media chưa ở trạng thái Sẵn sàng (PENDING/FAILED) nên chưa thể gửi sang AI Vision.",
      );
      return;
    }
    setAnalyzing(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        if (!reduced) {
          await new Promise((resolve) => window.setTimeout(resolve, 620));
        }
        const nowIso = new Date().toISOString();
        const fallbackPayload =
          payloadsByMedia[media.id] ?? DEMO_VISION_PAYLOADS["demo-media-a1"] ?? {};
        const filteredDetections = Array.isArray(fallbackPayload.detections)
          ? fallbackPayload.detections.filter((item) => {
              if (!item || typeof item !== "object") return false;
              const conf = Number((item as Record<string, unknown>).confidence ?? 0.9);
              return conf >= confidenceThreshold;
            })
          : [];
        const nextPayload = {
          ...fallbackPayload,
          detections: filteredDetections,
          processingTimeMs: media.mediaType === "VIDEO" ? 295 : 36,
        };
        const job: AnalysisJob = {
          id: makeVisionUid("demo-job"),
          mediaId: media.id,
          taskType,
          status: "SUCCEEDED",
          modelName: "yolov8n-poultry-coop",
          modelVersion: "1.2.0",
          startedAt: nowIso,
          completedAt: nowIso,
          createdAt: nowIso,
        };
        setJobsByMedia((prev) => ({ ...prev, [media.id]: job }));
        setPayloadsByMedia((prev) => ({ ...prev, [media.id]: nextPayload }));
        setNotice(`Đã chạy phân tích ${ANALYSIS_TASK_LABELS[taskType]} (dữ liệu mẫu Demo).`);
        return;
      }

      const created = await createMediaAnalysisJob(media.id, {
        taskType,
        confidenceThreshold,
      });
      const finishedJob = await waitForAnalysisJob(created.jobId);
      setJobsByMedia((prev) => ({ ...prev, [media.id]: finishedJob }));

      if (finishedJob.status === "SUCCEEDED" || finishedJob.status === "COMPLETED") {
        const res = await fetchAnalysisJobResult(created.jobId);
        setPayloadsByMedia((prev) => ({ ...prev, [media.id]: res.result }));
        setNotice(
          `Phân tích hoàn tất (${finishedJob.modelName ?? "AI Vision"} ${finishedJob.modelVersion ?? ""}).`,
        );
      } else {
        setError(
          finishedJob.error ??
            `Job phân tích kết thúc với trạng thái ${ANALYSIS_STATUS_LABELS[finishedJob.status]}.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không chạy được phân tích hình ảnh AI");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      if (isDemo) {
        const nowIso = new Date().toISOString();
        const mediaId = makeVisionUid("demo-upload");
        const localUrl = URL.createObjectURL(file);
        blobUrlMapRef.current[mediaId] = localUrl;
        const created: MediaFile = {
          id: mediaId,
          originalFilename: file.name,
          mediaType: file.type.startsWith("video/") ? "VIDEO" : "IMAGE",
          mimeType: file.type || "image/jpeg",
          fileSize: file.size,
          ...(uploadHouseId ? { houseId: uploadHouseId } : {}),
          sourceType: uploadSourceType,
          capturedAt: nowIso,
          createdAt: nowIso,
        };
        setPreviewUrls((prev) => ({ ...prev, [mediaId]: localUrl }));
        setMediaFiles((prev) => [created, ...prev]);
        setSelectedMediaId(mediaId);
        await runAnalysisForMedia(created);
        return;
      }

      const uploaded = await uploadMediaFile(file, {
        ...(uploadHouseId ? { houseId: uploadHouseId } : {}),
        sourceType: uploadSourceType,
        capturedAt: new Date().toISOString(),
      });
      const localUrl = URL.createObjectURL(file);
      blobUrlMapRef.current[uploaded.id] = localUrl;
      setPreviewUrls((prev) => ({ ...prev, [uploaded.id]: localUrl }));
      setMediaFiles((prev) => [uploaded, ...prev]);
      setSelectedMediaId(uploaded.id);
      await runAnalysisForMedia(uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tải tệp media lên thất bại");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="cine-page space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Camera & AI Vision
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Nhận diện cá thể gà bằng YOLO, phân tích mật độ 3 vùng Trái / Giữa / Phải và phát hiện
            cụm tụ đàn dày (DBSCAN).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
          {!isDemo ? (
            <Button
              variant="outline"
              size="sm"
              disabled={loadingMedia}
              onClick={() => {
                setLoadingMedia(true);
                setReloadKey((k) => k + 1);
              }}
            >
              <RefreshCw className={cn("size-4", loadingMedia && "animate-spin")} aria-hidden />
              Làm mới
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            disabled={uploading || analyzing || !canUpload}
            title={
              !canUpload ? "Tài khoản STAFF chưa được gán chuồng nào để tải tệp media" : undefined
            }
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="size-4" aria-hidden />
            {uploading ? "Đang tải lên…" : "Tải ảnh / video lên"}
          </Button>
          {selectedMedia ? (
            <Button
              size="sm"
              disabled={analyzing || uploading || !selectedMediaReady || !canOperateSelectedHouse}
              title={
                !selectedMediaReady
                  ? "Tệp đang PENDING hoặc FAILED, chưa thể chạy AI Vision"
                  : !canOperateSelectedHouse
                    ? "Chuồng không thuộc phạm vi phân công của tài khoản"
                    : undefined
              }
              onClick={() => void runAnalysisForMedia(selectedMedia)}
            >
              {analyzing ? <Spinner /> : <Play className="size-3.5" aria-hidden />}
              {analyzing ? "Đang suy luận…" : "Chạy AI Vision"}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Domain Safety Disclaimer — Phương án 1: Thẻ kính .glass-surface + vạch nhấn trái Xanh Sky sáng */}
      <div className="glass-surface flex items-start gap-3 rounded-xl border border-l-[3px] border-l-[#0369a1] px-4 py-3 text-xs dark:border-l-[#38bdf8]">
        <span
          aria-hidden
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#0369a1]/30 bg-[#0369a1]/12 text-[#0369a1] dark:border-[#38bdf8]/35 dark:bg-[#38bdf8]/15 dark:text-[#38bdf8]"
        >
          <Info className="size-4" />
        </span>
        <div className="leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">
            Lưu ý phạm vi đếm &amp; nguồn dữ liệu:
          </span>{" "}
          Số cá thể phát hiện là số gà nhìn thấy trong khung hình camera tại thời điểm chụp, không
          đồng nhất với tổng sĩ số cả đàn. AI Vision chỉ hỗ trợ quan sát phân bố và tụ đàn, không
          thay thế chẩn đoán thú y.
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

      {/* Upload & Inference Config Bar */}
      <Card className="flex flex-wrap items-end justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-muted-foreground">
            <span className="mb-1 block">Chuồng gắn kèm khi tải lên</span>
            <select
              className={inputClass}
              value={uploadHouseId}
              onChange={(e) => setUploadHouseId(e.target.value)}
            >
              <option value="">Không gắn chuồng</option>
              {houseOptions.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            <span className="mb-1 block">Nguồn dữ liệu</span>
            <select
              className={inputClass}
              value={uploadSourceType}
              onChange={(e) => setUploadSourceType(e.target.value as MediaSourceType)}
            >
              {SOURCE_OPTIONS.map((src) => (
                <option key={src} value={src}>
                  {MEDIA_SOURCE_LABELS[src]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            <span className="mb-1 block">Tác vụ AI</span>
            <select
              className={inputClass}
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as AnalysisTaskType)}
            >
              {TASK_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {ANALYSIS_TASK_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            <span className="mb-1 block">
              Ngưỡng tự tin ({Math.round(confidenceThreshold * 100)}%)
            </span>
            <select
              className={inputClass}
              value={String(confidenceThreshold)}
              onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
            >
              <option value="0.2">≥ 20%</option>
              <option value="0.25">≥ 25% (Mặc định)</option>
              <option value="0.5">≥ 50%</option>
              <option value="0.75">≥ 75%</option>
            </select>
          </label>
        </div>

        {/* Overlay switches */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={showBoxes}
            onClick={() => setShowBoxes((v) => !v)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors",
              showBoxes
                ? "border-primary/60 bg-primary/15 text-primary-text"
                : "border-border bg-card/60 text-muted-foreground hover:text-foreground",
            )}
          >
            <Eye className="size-3.5" aria-hidden />
            Khung YOLO
          </button>
          <button
            type="button"
            aria-pressed={showZones}
            onClick={() => setShowZones((v) => !v)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors",
              showZones
                ? "border-primary/60 bg-primary/15 text-primary-text"
                : "border-border bg-card/60 text-muted-foreground hover:text-foreground",
            )}
          >
            <Layers className="size-3.5" aria-hidden />3 vùng Trái/Giữa/Phải
          </button>
          <button
            type="button"
            aria-pressed={showClusters}
            onClick={() => setShowClusters((v) => !v)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors",
              showClusters
                ? "border-primary/60 bg-primary/15 text-primary-text"
                : "border-border bg-card/60 text-muted-foreground hover:text-foreground",
            )}
          >
            <Sparkles className="size-3.5" aria-hidden />
            Cụm DBSCAN
          </button>
        </div>
      </Card>

      {loadingMedia ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Đang tải danh sách media từ máy chủ…
        </div>
      ) : mediaFiles.length === 0 ? (
        <Card className="p-10 text-center">
          <Camera className="mx-auto size-9 text-muted-foreground" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-foreground">
            Chưa có hình ảnh hoặc video chuồng nào
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {canUpload ? (
              <>
                Bấm <strong>Tải ảnh / video lên</strong> để gửi tệp media qua Backend sang FastAPI
                AI Service nhận diện YOLO.
              </>
            ) : (
              "Tài khoản STAFF chưa được gán chuồng nào nên chưa thể tải tệp media lên."
            )}
          </p>
          <Button
            size="sm"
            className="mt-4"
            disabled={uploading || analyzing || !canUpload}
            title={
              !canUpload
                ? "Tài khoản STAFF chưa được gán chuồng nào để tải tệp media"
                : undefined
            }
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="size-4" aria-hidden />
            Tải ảnh đầu tiên
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid items-stretch gap-4 xl:grid-cols-[1.65fr_1fr]">
            {/* Left: 16:9 Vision Viewport + dải chỉ số suy luận liền khối (khớp phẳng đáy 2 cột ở mọi kích cỡ cửa sổ) */}
            <Card className="flex flex-col overflow-hidden p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-foreground">
                    <Camera className="size-3.5 text-primary-text" aria-hidden />
                    {selectedMedia?.originalFilename}
                  </span>
                  {selectedMedia ? (
                    <StatusBadge tone="secondary">
                      {MEDIA_SOURCE_LABELS[selectedMedia.sourceType]}
                    </StatusBadge>
                  ) : null}
                  {selectedMedia?.houseId ? (
                    <StatusBadge tone="default">{houseLabel(selectedMedia.houseId)}</StatusBadge>
                  ) : null}
                  {selectedMedia?.status && selectedMedia.status !== "READY" ? (
                    <StatusBadge tone={uploadStatusTone(selectedMedia.status)}>
                      {MEDIA_UPLOAD_STATUS_LABELS[selectedMedia.status]}
                    </StatusBadge>
                  ) : null}
                </div>
                {selectedMedia && !selectedMediaReady ? (
                  <StatusBadge tone={uploadStatusTone(selectedMedia.status)}>
                    {selectedMedia.status
                      ? MEDIA_UPLOAD_STATUS_LABELS[selectedMedia.status]
                      : "Chưa sẵn sàng"}
                  </StatusBadge>
                ) : activeJob ? (
                  <StatusBadge tone={jobStatusTone(activeJob.status)}>
                    {ANALYSIS_STATUS_LABELS[activeJob.status]}
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="outline">Chưa chạy job AI</StatusBadge>
                )}
              </div>

              {/* 16:9 Annotated Frame (giữ đúng tỷ lệ 16:9, không khoảng đen thừa trên/dưới) */}
              <div className="bg-[#161b22]">
                <div
                  className="relative aspect-video w-full overflow-hidden rounded-none bg-[#161b22]"
                  aria-label="Khung hình phân tích AI Vision"
                  onMouseMove={
                    showZones && selectedMediaReady && selectedMedia?.mediaType !== "VIDEO"
                      ? (event) => {
                          const rect = event.currentTarget.getBoundingClientRect();
                          if (rect.width <= 0) return;
                          const relX = (event.clientX - rect.left) / rect.width;
                          const zoneIdx = relX < 1 / 3 ? 0 : relX < 2 / 3 ? 1 : 2;
                          setHoveredZoneIdx((prev) => (prev === zoneIdx ? prev : zoneIdx));
                        }
                      : undefined
                  }
                  onMouseLeave={showZones ? () => setHoveredZoneIdx(null) : undefined}
                >
                  {!isDemo && selectedMedia && !selectedMediaReady ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
                      <AlertTriangle
                        className={cn(
                          "size-9",
                          selectedMedia.status === "FAILED" ? "text-critical" : "text-attention",
                        )}
                        aria-hidden
                      />
                      <div className="max-w-md space-y-1">
                        <p className="text-sm font-semibold text-white">
                          {selectedMedia.status === "FAILED"
                            ? "Tệp media tải lên thất bại"
                            : "Tệp media chưa hoàn tất tải lên"}
                        </p>
                        <p className="text-xs text-slate-300">
                          {selectedMedia.status === "FAILED"
                            ? "Bản ghi này không có dữ liệu hợp lệ trên bộ lưu trữ. Hãy tải lại tệp mới để chạy phân tích AI."
                            : "Hệ thống chưa nhận bước xác nhận hoàn tất cho bản ghi này nên tạm bỏ qua tải nội dung."}
                        </p>
                      </div>
                      {selectedMedia.status === "PENDING" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={completingMediaId === selectedMedia.id}
                          onClick={() => void handleCompletePendingMedia(selectedMedia)}
                        >
                          {completingMediaId === selectedMedia.id ? (
                            <Spinner />
                          ) : (
                            <RefreshCw className="size-3.5" aria-hidden />
                          )}
                          Xác nhận hoàn tất tải lên
                        </Button>
                      ) : null}
                    </div>
                  ) : activePreviewUrl && selectedMedia?.mediaType !== "VIDEO" ? (
                    <img
                      src={activePreviewUrl}
                      alt={selectedMedia?.originalFilename ?? "Khung hình chuồng"}
                      className="h-full w-full object-fill"
                    />
                  ) : activePreviewUrl && selectedMedia?.mediaType === "VIDEO" ? (
                    <video
                      src={activePreviewUrl}
                      controls
                      onTimeUpdate={(event) => {
                        if (!selectedMedia) return;
                        const sec = Math.floor(event.currentTarget.currentTime);
                        setVideoSecByMedia((prev) =>
                          prev[selectedMedia.id] === sec
                            ? prev
                            : { ...prev, [selectedMedia.id]: sec },
                        );
                      }}
                      className="h-full w-full object-contain"
                    />
                  ) : isDemo ? (
                    <SyntheticCoopBackdrop detections={parsed.detections} />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center gap-2 text-xs text-slate-300">
                      <Spinner />
                      Đang tải khung hình từ máy chủ…
                    </div>
                  )}

                  {/* 3-Zone Dividers & 2-Way Hover Highlight (TRÁI / GIỮA / PHẢI) */}
                  {showZones && selectedMediaReady ? (
                    <div className="pointer-events-none absolute inset-0">
                      {[0, 1, 2].map((zoneIdx) => {
                        const activeZone = hoveredZoneIdx === zoneIdx;
                        const dimmedZone = hoveredZoneIdx !== null && hoveredZoneIdx !== zoneIdx;
                        return (
                          <div
                            key={`zone-slice-${zoneIdx}`}
                            style={{
                              left: `${(zoneIdx * 100) / 3}%`,
                              width: "33.3334%",
                            }}
                            className={cn(
                              "absolute inset-y-0 transition-[background-color,box-shadow,opacity] duration-200",
                              activeZone
                                ? "bg-amber-400/15 shadow-[inset_0_0_0_1.5px_rgba(251,191,36,0.75)]"
                                : dimmedZone
                                  ? "bg-black/35"
                                  : "bg-transparent",
                            )}
                          />
                        );
                      })}
                      <div
                        className="absolute inset-y-0 border-l border-dashed border-amber-300/65"
                        style={{ left: "33.333%" }}
                      />
                      <div
                        className="absolute inset-y-0 border-l border-dashed border-amber-300/65"
                        style={{ left: "66.667%" }}
                      />
                      <span
                        className={cn(
                          "absolute left-2 top-2 rounded px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors duration-200",
                          hoveredZoneIdx === 0
                            ? "bg-amber-400 text-slate-950"
                            : "bg-black/70 text-amber-200",
                        )}
                      >
                        KHU TRÁI
                      </span>
                      <span
                        className={cn(
                          "absolute left-1/2 top-2 -translate-x-1/2 rounded px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors duration-200",
                          hoveredZoneIdx === 1
                            ? "bg-amber-400 text-slate-950"
                            : "bg-black/70 text-amber-200",
                        )}
                      >
                        KHU GIỮA
                      </span>
                      <span
                        className={cn(
                          "absolute right-2 top-2 rounded px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors duration-200",
                          hoveredZoneIdx === 2
                            ? "bg-amber-400 text-slate-950"
                            : "bg-black/70 text-amber-200",
                        )}
                      >
                        KHU PHẢI
                      </span>
                    </div>
                  ) : null}

                  {/* DBSCAN Dense Piling Clusters */}
                  {showClusters
                    ? parsed.clusters.map((cluster) => {
                        const diameterPct = Math.max(14, Math.min(48, cluster.spreadRadius * 200));
                        return (
                          <div
                            key={`cluster-${cluster.clusterId}`}
                            style={{
                              left: `${(cluster.centroidX * 100).toFixed(2)}%`,
                              top: `${(cluster.centroidY * 100).toFixed(2)}%`,
                              width: `${diameterPct.toFixed(1)}%`,
                              height: `${(diameterPct * 1.45).toFixed(1)}%`,
                            }}
                            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-red-400 bg-red-500/18"
                          >
                            <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-red-700 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white shadow">
                              Tụ đàn dày ({cluster.memberCount} con)
                            </span>
                          </div>
                        );
                      })
                    : null}

                  {/* YOLO Center-Normalized Bounding Boxes */}
                  {showBoxes
                    ? parsed.detections.map((det) => {
                        const leftPct = Math.max(0, (det.bbox.x - det.bbox.w / 2) * 100);
                        const topPct = Math.max(0, (det.bbox.y - det.bbox.h / 2) * 100);
                        const widthPct = Math.min(100 - leftPct, det.bbox.w * 100);
                        const heightPct = Math.min(100 - topPct, det.bbox.h * 100);
                        return (
                          <div
                            key={det.id}
                            style={{
                              left: `${leftPct.toFixed(2)}%`,
                              top: `${topPct.toFixed(2)}%`,
                              width: `${widthPct.toFixed(2)}%`,
                              height: `${heightPct.toFixed(2)}%`,
                            }}
                            className="pointer-events-none absolute rounded-[4px] border-2 border-amber-400 bg-amber-400/10"
                          >
                            <span className="absolute -top-[18px] left-0 rounded bg-amber-400 px-1 py-0.5 font-mono text-[11px] font-bold leading-none text-slate-950">
                              {Math.round(det.confidence * 100)}%
                            </span>
                          </div>
                        );
                      })
                    : null}

                  {/* Hiệu ứng tia quét khi YOLO đang suy luận */}
                  {analyzing ? (
                    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden bg-black/45">
                      <div className="vision-scan-beam absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-amber-400/35 to-amber-300/75" />
                      <div className="flex h-full items-center justify-center">
                        <span className="inline-flex items-center gap-2 rounded-md border border-amber-300/50 bg-black/80 px-3 py-1.5 font-mono text-xs font-semibold text-amber-200 shadow-lg">
                          <Spinner />
                          YOLO đang suy luận…
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {/* Thanh HUD góc dưới trái: mã Camera + mốc thời gian chụp / bộ đếm video */}
                  {selectedMedia ? (
                    <div
                      className={cn(
                        "absolute left-2.5 z-10 inline-flex items-center gap-2 rounded bg-black/75 px-2 py-1 font-mono text-[11px] font-semibold text-white shadow",
                        activePreviewUrl && selectedMedia.mediaType === "VIDEO"
                          ? "bottom-12"
                          : "bottom-2.5",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          selectedMedia.mediaType === "VIDEO"
                            ? cn("bg-red-500", demoVideoPlaying && "timeline-due-dot")
                            : "bg-amber-400",
                        )}
                      />
                      <span>
                        {activeCamCode} •{" "}
                        {selectedMedia.mediaType === "VIDEO"
                          ? `${formatDurationClock(currentVideoSec)}${selectedMedia.durationSeconds ? ` / ${formatDurationClock(videoDurationSec)}` : ""}`
                          : formatCaptureClock(selectedMedia.capturedAt ?? selectedMedia.createdAt)}
                      </span>
                      {isSyntheticDemoVideo ? (
                        <button
                          type="button"
                          onClick={() => setDemoVideoPlaying((v) => !v)}
                          aria-label={
                            demoVideoPlaying ? "Tạm dừng mô phỏng video" : "Phát mô phỏng video"
                          }
                          className="ml-0.5 inline-flex items-center justify-center rounded bg-white/15 p-0.5 text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                        >
                          {demoVideoPlaying ? (
                            <Pause className="size-3" aria-hidden />
                          ) : (
                            <Play className="size-3" aria-hidden />
                          )}
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Chú thích góc dưới phải (chỉ hiện trên khung mô phỏng đồ hoạ Demo) */}
                  {isDemo && !activePreviewUrl ? (
                    <div className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 hidden items-center gap-2.5 rounded bg-black/75 px-2.5 py-1 text-[11px] text-slate-100 shadow sm:inline-flex">
                      <span className="font-medium">Mô phỏng đồ hoạ từ trên cao</span>
                      <span aria-hidden className="text-slate-400">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          aria-hidden
                          className="h-2 w-2 rounded-full border border-[#d99b4e] bg-[#8d5b24]"
                        />
                        Máng ăn
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          aria-hidden
                          className="h-2 w-2 rounded-full border border-[#62b0e8] bg-[#1e3a5f]"
                        />
                        Máng uống
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Dải KPI suy luận gắn liền chân khung camera — giúp 2 cột khớp chiều cao gọn gàng ở cả phóng to lẫn thu nhỏ */}
              <div className="mt-auto grid grid-cols-1 divide-y divide-border/70 border-t border-border/70 bg-secondary/45 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="px-4 py-3">
                  <div className="text-xs font-semibold text-muted-foreground">
                    Cá thể trong khung
                  </div>
                  <div className="mt-0.5 font-mono text-xl font-bold text-foreground tabular">
                    <SmoothNumber
                      value={parsed.totalCount}
                      suffix=" con"
                      duration={860}
                      reactiveDuration={620}
                      delay={0}
                    />
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    Đếm trên {parsed.framesProcessed} khung hình
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-xs font-semibold text-muted-foreground">
                    Độ tự tin trung bình
                  </div>
                  <div className="mt-0.5 font-mono text-xl font-bold text-foreground tabular">
                    <SmoothNumber
                      value={parsed.avgConfidence !== null ? parsed.avgConfidence * 100 : null}
                      decimals={1}
                      suffix="%"
                      duration={860}
                      reactiveDuration={620}
                      delay={90}
                    />
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    Ngưỡng lọc ≥ {Math.round(confidenceThreshold * 100)}%
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-xs font-semibold text-muted-foreground">
                    Thời gian xử lý
                  </div>
                  <div className="mt-0.5 font-mono text-xl font-bold text-foreground tabular">
                    <SmoothNumber
                      value={parsed.processingTimeMs}
                      suffix=" ms"
                      duration={860}
                      reactiveDuration={620}
                      delay={180}
                    />
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {selectedMedia?.mediaType === "VIDEO" ? "Phân tích video" : "Suy luận ảnh tĩnh"}
                  </div>
                </div>
              </div>
            </Card>

            {/* Right: Cluster Alert, 3-Zone Distribution & Provenance */}
            <div className="flex flex-col gap-3">
              {parsed.clusters.length > 0 ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-md border border-critical/45 bg-critical/10 p-3.5 text-xs text-critical"
                >
                  <AlertTriangle className="size-4 shrink-0" aria-hidden />
                  <div>
                    <div className="font-semibold">
                      Phát hiện {parsed.clusters.length} cụm tụ đàn mật độ cao (DBSCAN)
                    </div>
                    <p className="mt-0.5">
                      Có {parsed.clusters[0]?.memberCount ?? 0} cá thể tụ sát nhau ở toạ độ (
                      {Math.round((parsed.clusters[0]?.centroidX ?? 0) * 100)}%,{" "}
                      {Math.round((parsed.clusters[0]?.centroidY ?? 0) * 100)}%). Khuyến nghị kiểm
                      tra nhiệt độ cục bộ hoặc luồng gió lùa tại chuồng.
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Phân bố mật độ 3 vùng */}
              <Card className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-foreground">
                    Phân bố mật độ theo vùng khung hình
                  </h2>
                  <span className="shrink-0 whitespace-nowrap text-xs text-muted-foreground">
                    Theo tâm khung nhận diện
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {parsed.regions.map((region, regionIdx) => {
                    const pct = Math.round(region.ratio * 100);
                    const fillPct = Math.min(100, Math.max(pct, region.count > 0 ? 4 : 0));
                    const highSkew = pct >= 55 && parsed.totalCount >= 5;
                    const isHovered = hoveredZoneIdx === regionIdx;
                    return (
                      <div
                        key={region.regionId}
                        tabIndex={0}
                        onMouseEnter={() => setHoveredZoneIdx(regionIdx)}
                        onMouseLeave={() =>
                          setHoveredZoneIdx((prev) => (prev === regionIdx ? null : prev))
                        }
                        onFocus={() => setHoveredZoneIdx(regionIdx)}
                        onBlur={() =>
                          setHoveredZoneIdx((prev) => (prev === regionIdx ? null : prev))
                        }
                        className={cn(
                          "-mx-2 space-y-1.5 rounded-sm px-2 py-1.5 text-xs transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                          isHovered ? "bg-primary/10" : "hover:bg-secondary/45",
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={cn(
                              "font-medium transition-colors duration-200",
                              isHovered ? "text-primary-text" : "text-foreground",
                            )}
                          >
                            {region.regionName}
                          </span>
                          <span className="font-mono text-muted-foreground tabular">
                            <SmoothNumber
                              value={region.count}
                              duration={1050}
                              reactiveDuration={780}
                              delay={regionIdx * 110}
                            />{" "}
                            con (
                            <SmoothNumber
                              value={pct}
                              suffix="%"
                              duration={1050}
                              reactiveDuration={780}
                              delay={regionIdx * 110}
                            />
                            )
                          </span>
                        </div>
                        <AnimatedProgressBar
                          percent={fillPct}
                          delayMs={regionIdx * 110}
                          durationMs={1050}
                          reactiveDurationMs={780}
                          sheen={highSkew}
                          trackClassName="h-2 w-full"
                          barClassName={cn(
                            "transition-[background-color,filter] duration-200",
                            highSkew ? "bg-warning" : "bg-primary",
                            isHovered && "brightness-110",
                          )}
                        />
                      </div>
                    );
                  })}
                </div>
              </Card>

              {/* Truy xuất nguồn gốc media & Job AI */}
              <Card className="flex flex-1 flex-col p-4">
                <h2 className="text-sm font-semibold text-foreground">
                  Truy xuất nguồn gốc & Thông tin Job AI
                </h2>
                {selectedMedia ? (
                  <dl className="mt-3 flex flex-1 flex-col justify-between divide-y divide-border/60 text-xs">
                    <div className="flex items-center justify-between gap-3 py-1.5">
                      <dt className="shrink-0 whitespace-nowrap text-muted-foreground">Tệp gốc</dt>
                      <dd className="min-w-0 truncate text-right font-mono text-foreground">
                        {selectedMedia.originalFilename}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1.5">
                      <dt className="shrink-0 whitespace-nowrap text-muted-foreground">
                        Trạng thái tệp
                      </dt>
                      <dd className="text-foreground">
                        <StatusBadge tone={uploadStatusTone(selectedMedia.status)}>
                          {MEDIA_UPLOAD_STATUS_LABELS[selectedMedia.status ?? "READY"]}
                        </StatusBadge>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1.5">
                      <dt className="shrink-0 whitespace-nowrap text-muted-foreground">
                        Nguồn media
                      </dt>
                      <dd className="min-w-0 truncate text-right font-medium text-foreground">
                        {MEDIA_SOURCE_LABELS[selectedMedia.sourceType]}
                        {selectedMedia.sourceDataset ? ` (${selectedMedia.sourceDataset})` : ""}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1.5">
                      <dt className="shrink-0 whitespace-nowrap text-muted-foreground">
                        Mô hình suy luận
                      </dt>
                      <dd className="min-w-0 truncate text-right font-mono text-foreground">
                        {activeJob?.modelName ?? "—"}
                        {activeJob?.modelVersion ? ` v${activeJob.modelVersion}` : ""}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1.5">
                      <dt className="shrink-0 whitespace-nowrap text-muted-foreground">
                        Mã lượt phân tích
                      </dt>
                      <dd
                        title={activeJob?.id}
                        className="min-w-0 truncate text-right font-mono text-foreground"
                      >
                        {activeJob?.id ?? "Chưa chạy"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-1.5">
                      <dt className="shrink-0 whitespace-nowrap text-muted-foreground">
                        Thời điểm chụp / tải lên
                      </dt>
                      <dd className="shrink-0 whitespace-nowrap text-right text-foreground tabular">
                        {formatDate(selectedMedia.capturedAt ?? selectedMedia.createdAt)}
                      </dd>
                    </div>
                  </dl>
                ) : null}
              </Card>
            </div>
          </div>

          {/* Media Gallery Selector (full-width dưới 2 cột, cân bố cục không còn góc chết) */}
          <Card className="p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Danh sách tệp media ({mediaFiles.length})
              </span>
              <span className="text-xs text-muted-foreground">
                Chọn khung hình để xem hoặc chạy lại AI
              </span>
            </div>
            <div
              className={cn(
                "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3",
                mediaFiles.length > 3 && "xl:grid-cols-4",
              )}
            >
              {mediaFiles.map((item) => {
                const active = selectedMedia?.id === item.id;
                const itemJob = jobsByMedia[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectMedia(item)}
                    className={cn(
                      "flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left text-xs transition-colors",
                      active
                        ? "border-primary/60 bg-primary/12 text-foreground"
                        : "border-border/70 bg-secondary/35 text-muted-foreground hover:bg-secondary/65",
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-mono font-semibold text-foreground">
                        {item.mediaType === "VIDEO" ? (
                          <FileVideo className="size-3.5 shrink-0 text-primary-text" aria-hidden />
                        ) : (
                          <FileImage className="size-3.5 shrink-0 text-primary-text" aria-hidden />
                        )}
                        <span className="truncate">{item.originalFilename}</span>
                      </span>
                      {item.mediaType === "VIDEO" ? (
                        <span className="shrink-0 whitespace-nowrap rounded-md bg-primary/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary-text">
                          Video
                        </span>
                      ) : null}
                    </div>
                    <div className="flex w-full items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">{houseLabel(item.houseId)}</span>
                      <span className="shrink-0 whitespace-nowrap tabular">
                        {formatBytes(item.fileSize)}
                      </span>
                    </div>
                    <div className="flex w-full items-center justify-between gap-2 text-xs">
                      <span className="truncate">{MEDIA_SOURCE_LABELS[item.sourceType]}</span>
                      {item.status && item.status !== "READY" ? (
                        <span
                          className={cn(
                            "shrink-0 whitespace-nowrap font-semibold",
                            item.status === "FAILED" ? "text-critical" : "text-attention",
                          )}
                        >
                          {MEDIA_UPLOAD_STATUS_LABELS[item.status]}
                        </span>
                      ) : itemJob ? (
                        <span className="shrink-0 whitespace-nowrap font-semibold text-normal">
                          {ANALYSIS_STATUS_LABELS[itemJob.status]}
                        </span>
                      ) : (
                        <span className="shrink-0 whitespace-nowrap">
                          {formatRelative(item.createdAt)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

/** Khung mô phỏng mặt sàn chuồng gà góc nhìn camera trên cao cho dữ liệu mẫu Demo (canvas). */
function SyntheticCoopBackdrop({ detections }: { detections: ParsedVisionDetection[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 640;
    const h = 360;
    ctx.clearRect(0, 0, w, h);

    // Ánh đèn úm trên nền trấu chuồng gà
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.58);
    glow.addColorStop(0, "#3a2c1a");
    glow.addColorStop(0.65, "#221c15");
    glow.addColorStop(1, "#14181f");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Lưới vân chéo 45° mờ tạo chiều sâu nền cảm biến camera trên cao (chỉ dùng cho bản Demo)
    ctx.save();
    ctx.strokeStyle = "rgba(180, 148, 108, 0.085)";
    ctx.lineWidth = 1;
    for (let x = -h; x < w + h; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }
    ctx.restore();

    // Đường ống máng ăn & máng uống
    ctx.strokeStyle = "#52412c";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 112);
    ctx.lineTo(w, 112);
    ctx.stroke();

    ctx.strokeStyle = "#334e68";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 248);
    ctx.lineTo(w, 248);
    ctx.stroke();

    for (const cx of [90, 210, 330, 450, 560]) {
      ctx.beginPath();
      ctx.arc(cx, 112, 13, 0, Math.PI * 2);
      ctx.fillStyle = "#8d5b24";
      ctx.fill();
      ctx.strokeStyle = "#d99b4e";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, 248, 8, 0, Math.PI * 2);
      ctx.fillStyle = "#1e3a5f";
      ctx.fill();
      ctx.strokeStyle = "#62b0e8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Vẽ thân gà con tại đúng tâm bbox để khung YOLO khớp trực quan
    for (const det of detections) {
      const cx = det.bbox.x * w;
      const cy = det.bbox.y * h;
      ctx.save();
      ctx.translate(cx, cy);

      ctx.beginPath();
      ctx.ellipse(0, 2, 14, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#f4cf8b";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(8, -4, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = "#fae2b4";
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(14, -4);
      ctx.lineTo(19, -2);
      ctx.lineTo(14, 0);
      ctx.closePath();
      ctx.fillStyle = "#e67e22";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(10, -5.5, 1.2, 0, Math.PI * 2);
      ctx.fillStyle = "#111827";
      ctx.fill();

      ctx.restore();
    }
  }, [detections]);

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={360}
      className="block h-full w-full select-none"
      aria-hidden="true"
    />
  );
}
