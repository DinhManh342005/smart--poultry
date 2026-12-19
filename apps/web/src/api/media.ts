import { api, ApiClientError } from "./client";
import type {
  AnalysisJob,
  AnalysisJobCreated,
  AnalysisJobResult,
  AnalysisTaskType,
  MediaFile,
  MediaSourceType,
  MediaTypeKind,
  PageResponse,
  UploadTicketResponse,
  VisionDetectionBox,
} from "./types";

function minutesAgoIso(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export const DEFAULT_VISION_REGIONS = [
  { regionId: "left", name: "Khu Trái", rect: [0.1667, 0.5, 0.3333, 1.0] },
  { regionId: "center", name: "Khu Giữa", rect: [0.5, 0.5, 0.3334, 1.0] },
  { regionId: "right", name: "Khu Phải", rect: [0.8333, 0.5, 0.3333, 1.0] },
];

export interface ParsedRegionStat {
  regionId: string;
  regionName: string;
  count: number;
  ratio: number;
}

export interface ParsedDenseCluster {
  clusterId: number;
  memberCount: number;
  centroidX: number;
  centroidY: number;
  spreadRadius: number;
}

export interface ParsedVisionDetection {
  id: string;
  className: string;
  confidence: number;
  bbox: VisionDetectionBox;
  regionName?: string;
}

export interface ParsedVisionResult {
  detections: ParsedVisionDetection[];
  regions: ParsedRegionStat[];
  clusters: ParsedDenseCluster[];
  totalCount: number;
  avgConfidence: number | null;
  processingTimeMs: number | null;
  framesProcessed: number;
}

export function isMediaReady(media: Pick<MediaFile, "status"> | null | undefined): boolean {
  if (!media) return false;
  return !media.status || media.status === "READY";
}

export const DEMO_MEDIA_FILES: MediaFile[] = [
  {
    id: "demo-media-a1",
    originalFilename: "cam_chuong_a_khu_um_0930.jpg",
    mediaType: "IMAGE",
    mimeType: "image/jpeg",
    fileSize: 418_240,
    status: "READY",
    width: 1280,
    height: 720,
    houseId: "h-a",
    flockId: "demo-flock-a",
    sourceType: "PUBLIC_DATASET",
    sourceDataset: "ChickSense Broiler Coop Sample",
    capturedAt: minutesAgoIso(14),
    createdAt: minutesAgoIso(14),
  },
  {
    id: "demo-media-b1",
    originalFilename: "cam_chuong_b_goc_quat_1410.mp4",
    mediaType: "VIDEO",
    mimeType: "video/mp4",
    fileSize: 4_820_400,
    status: "READY",
    width: 1280,
    height: 720,
    durationSeconds: 30,
    houseId: "h-b",
    flockId: "demo-flock-b",
    sourceType: "PUBLIC_DATASET",
    sourceDataset: "ChickSense Thermal Huddling Sample",
    capturedAt: minutesAgoIso(26),
    createdAt: minutesAgoIso(25),
  },
  {
    id: "demo-media-c1",
    originalFilename: "cam_chuong_c_mang_an_0815.jpg",
    mediaType: "IMAGE",
    mimeType: "image/jpeg",
    fileSize: 389_120,
    status: "READY",
    width: 1280,
    height: 720,
    houseId: "h-c",
    flockId: "demo-flock-c",
    sourceType: "SIMULATED",
    capturedAt: minutesAgoIso(65),
    createdAt: minutesAgoIso(64),
  },
];

export const DEMO_ANALYSIS_JOBS: Record<string, AnalysisJob> = {
  "demo-media-a1": {
    id: "demo-job-a1",
    mediaId: "demo-media-a1",
    taskType: "DETECTION",
    status: "SUCCEEDED",
    modelName: "yolov8n-poultry-coop",
    modelVersion: "1.2.0",
    startedAt: minutesAgoIso(14),
    completedAt: minutesAgoIso(14),
    createdAt: minutesAgoIso(14),
  },
  "demo-media-b1": {
    id: "demo-job-b1",
    mediaId: "demo-media-b1",
    taskType: "BEHAVIOR",
    status: "SUCCEEDED",
    modelName: "yolov8n-poultry-coop",
    modelVersion: "1.2.0",
    startedAt: minutesAgoIso(25),
    completedAt: minutesAgoIso(25),
    createdAt: minutesAgoIso(25),
  },
  "demo-media-c1": {
    id: "demo-job-c1",
    mediaId: "demo-media-c1",
    taskType: "COUNTING",
    status: "SUCCEEDED",
    modelName: "yolov8n-poultry-coop",
    modelVersion: "1.2.0",
    startedAt: minutesAgoIso(64),
    completedAt: minutesAgoIso(64),
    createdAt: minutesAgoIso(64),
  },
};

export const DEMO_VISION_PAYLOADS: Record<string, Record<string, unknown>> = {
  "demo-media-a1": {
    processingTimeMs: 42,
    framesProcessed: 1,
    detections: [
      { className: "chicken", confidence: 0.94, bbox: { x: 0.14, y: 0.34, w: 0.075, h: 0.12 } },
      { className: "chicken", confidence: 0.91, bbox: { x: 0.24, y: 0.58, w: 0.08, h: 0.125 } },
      { className: "chicken", confidence: 0.89, bbox: { x: 0.19, y: 0.76, w: 0.072, h: 0.115 } },
      { className: "chicken", confidence: 0.95, bbox: { x: 0.42, y: 0.31, w: 0.078, h: 0.12 } },
      { className: "chicken", confidence: 0.92, bbox: { x: 0.51, y: 0.52, w: 0.082, h: 0.13 } },
      { className: "chicken", confidence: 0.9, bbox: { x: 0.59, y: 0.71, w: 0.076, h: 0.12 } },
      { className: "chicken", confidence: 0.88, bbox: { x: 0.46, y: 0.78, w: 0.074, h: 0.118 } },
      { className: "chicken", confidence: 0.93, bbox: { x: 0.74, y: 0.36, w: 0.078, h: 0.122 } },
      { className: "chicken", confidence: 0.91, bbox: { x: 0.83, y: 0.56, w: 0.08, h: 0.125 } },
      { className: "chicken", confidence: 0.87, bbox: { x: 0.78, y: 0.77, w: 0.075, h: 0.12 } },
    ],
    denseClusters: [],
  },
  "demo-media-b1": {
    processingTimeMs: 312,
    framesProcessed: 15,
    detections: [
      { className: "chicken", confidence: 0.9, bbox: { x: 0.16, y: 0.48, w: 0.075, h: 0.12 } },
      { className: "chicken", confidence: 0.88, bbox: { x: 0.47, y: 0.44, w: 0.078, h: 0.122 } },
      { className: "chicken", confidence: 0.95, bbox: { x: 0.74, y: 0.38, w: 0.074, h: 0.118 } },
      { className: "chicken", confidence: 0.93, bbox: { x: 0.79, y: 0.43, w: 0.076, h: 0.12 } },
      { className: "chicken", confidence: 0.92, bbox: { x: 0.84, y: 0.39, w: 0.072, h: 0.116 } },
      { className: "chicken", confidence: 0.91, bbox: { x: 0.76, y: 0.51, w: 0.078, h: 0.122 } },
      { className: "chicken", confidence: 0.94, bbox: { x: 0.82, y: 0.53, w: 0.075, h: 0.118 } },
      { className: "chicken", confidence: 0.89, bbox: { x: 0.87, y: 0.48, w: 0.073, h: 0.115 } },
      { className: "chicken", confidence: 0.86, bbox: { x: 0.79, y: 0.61, w: 0.074, h: 0.118 } },
    ],
    denseClusters: [
      {
        clusterId: 0,
        memberCount: 7,
        centroidX: 0.8,
        centroidY: 0.47,
        spreadRadius: 0.13,
      },
    ],
  },
  "demo-media-c1": {
    processingTimeMs: 39,
    framesProcessed: 1,
    detections: [
      { className: "chicken", confidence: 0.93, bbox: { x: 0.18, y: 0.42, w: 0.085, h: 0.135 } },
      { className: "chicken", confidence: 0.91, bbox: { x: 0.28, y: 0.64, w: 0.084, h: 0.132 } },
      { className: "chicken", confidence: 0.95, bbox: { x: 0.48, y: 0.45, w: 0.088, h: 0.138 } },
      { className: "chicken", confidence: 0.92, bbox: { x: 0.56, y: 0.67, w: 0.086, h: 0.135 } },
      { className: "chicken", confidence: 0.9, bbox: { x: 0.75, y: 0.43, w: 0.085, h: 0.134 } },
      { className: "chicken", confidence: 0.89, bbox: { x: 0.84, y: 0.66, w: 0.083, h: 0.13 } },
    ],
    denseClusters: [],
  },
};

function toStr(val: unknown): string {
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  return "";
}

function toNum(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim()) {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function parseVisionResult(raw?: Record<string, unknown> | null): ParsedVisionResult {
  if (!raw) {
    return {
      detections: [],
      regions: [],
      clusters: [],
      totalCount: 0,
      avgConfidence: null,
      processingTimeMs: null,
      framesProcessed: 0,
    };
  }

  const rawDetections = Array.isArray(raw.detections) ? raw.detections : [];
  const detections: ParsedVisionDetection[] = rawDetections
    .map((entry, idx): ParsedVisionDetection | null => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as Record<string, unknown>;
      const bboxObj =
        obj.bbox && typeof obj.bbox === "object" ? (obj.bbox as Record<string, unknown>) : obj;
      const x = toNum(bboxObj.x);
      const y = toNum(bboxObj.y);
      const w = toNum(bboxObj.w);
      const h = toNum(bboxObj.h);
      if (x === null || y === null || w === null || h === null) return null;
      const confidence = toNum(obj.confidence) ?? 0.85;
      const className =
        typeof obj.className === "string"
          ? obj.className
          : typeof obj.class_name === "string"
            ? obj.class_name
            : "chicken";
      const regionName =
        typeof obj.regionName === "string"
          ? obj.regionName
          : typeof obj.region_name === "string"
            ? obj.region_name
            : undefined;
      return {
        id: `det-${idx}`,
        className,
        confidence,
        bbox: { x, y, w, h, confidence, label: className },
        ...(regionName ? { regionName } : {}),
      };
    })
    .filter((item): item is ParsedVisionDetection => item !== null);

  const rawRegions = Array.isArray(raw.regionDistribution)
    ? raw.regionDistribution
    : Array.isArray(raw.region_distribution)
      ? raw.region_distribution
      : [];

  let regions: ParsedRegionStat[] = rawRegions
    .map((entry): ParsedRegionStat | null => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as Record<string, unknown>;
      const regionId = toStr(obj.regionId ?? obj.region_id);
      const regionName = toStr(obj.regionName ?? obj.region_name) || regionId;
      const count = toNum(obj.count) ?? 0;
      const ratio = toNum(obj.ratio) ?? 0;
      return { regionId, regionName, count, ratio };
    })
    .filter((item): item is ParsedRegionStat => item !== null);

  if (regions.length === 0) {
    const leftCount = detections.filter((d) => d.bbox.x < 1 / 3).length;
    const centerCount = detections.filter((d) => d.bbox.x >= 1 / 3 && d.bbox.x < 2 / 3).length;
    const rightCount = detections.length - leftCount - centerCount;
    const denom = Math.max(1, detections.length);
    regions = [
      { regionId: "left", regionName: "Khu Trái", count: leftCount, ratio: leftCount / denom },
      {
        regionId: "center",
        regionName: "Khu Giữa",
        count: centerCount,
        ratio: centerCount / denom,
      },
      { regionId: "right", regionName: "Khu Phải", count: rightCount, ratio: rightCount / denom },
    ];
  }

  const rawClusters = Array.isArray(raw.denseClusters)
    ? raw.denseClusters
    : Array.isArray(raw.dense_clusters)
      ? raw.dense_clusters
      : [];
  const clusters: ParsedDenseCluster[] = rawClusters
    .map((entry, idx): ParsedDenseCluster | null => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as Record<string, unknown>;
      const centroidX = toNum(obj.centroidX ?? obj.centroid_x);
      const centroidY = toNum(obj.centroidY ?? obj.centroid_y);
      if (centroidX === null || centroidY === null) return null;
      return {
        clusterId: toNum(obj.clusterId ?? obj.cluster_id) ?? idx,
        memberCount: toNum(obj.memberCount ?? obj.member_count) ?? 0,
        centroidX,
        centroidY,
        spreadRadius: toNum(obj.spreadRadius ?? obj.spread_radius) ?? 0.12,
      };
    })
    .filter((item): item is ParsedDenseCluster => item !== null);

  const countPerFrame = Array.isArray(raw.countPerFrame)
    ? raw.countPerFrame
    : Array.isArray(raw.count_per_frame)
      ? raw.count_per_frame
      : [];
  const firstFrameCount = toNum(countPerFrame[0]);
  const totalCount = detections.length > 0 ? detections.length : (firstFrameCount ?? 0);

  const avgConfidence =
    detections.length > 0
      ? detections.reduce((sum, d) => sum + d.confidence, 0) / detections.length
      : null;

  return {
    detections,
    regions,
    clusters,
    totalCount,
    avgConfidence,
    processingTimeMs: toNum(raw.processingTimeMs ?? raw.processing_time_ms),
    framesProcessed: toNum(raw.framesProcessed ?? raw.frames_processed) ?? (totalCount > 0 ? 1 : 0),
  };
}

export interface MediaListQuery {
  houseId?: string;
  flockId?: string;
  mediaType?: MediaTypeKind;
  sourceType?: MediaSourceType;
  page?: number;
  size?: number;
}

export function buildMediaListPath(query: MediaListQuery = {}): string {
  const params = new URLSearchParams();
  if (query.houseId) params.set("houseId", query.houseId);
  if (query.flockId) params.set("flockId", query.flockId);
  if (query.mediaType) params.set("mediaType", query.mediaType);
  if (query.sourceType) params.set("sourceType", query.sourceType);
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.size !== undefined) params.set("size", String(query.size));
  const search = params.toString();
  return search ? `/media?${search}` : "/media";
}

export function fetchMediaList(
  query: MediaListQuery = { page: 0, size: 30 },
): Promise<PageResponse<MediaFile>> {
  return api.get<PageResponse<MediaFile>>(buildMediaListPath(query));
}

export interface UploadMediaMeta {
  houseId?: string;
  flockId?: string;
  sourceType?: MediaSourceType;
  sourceDataset?: string;
  capturedAt?: string;
}

function inferMimeType(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "bmp":
      return "image/bmp";
    case "mp4":
      return "video/mp4";
    case "avi":
      return "video/x-msvideo";
    case "mov":
      return "video/quicktime";
    case "webm":
      return "video/webm";
    default:
      return "application/octet-stream";
  }
}

export function createUploadTicket(
  file: File,
  meta: UploadMediaMeta = {},
): Promise<UploadTicketResponse> {
  return api.post<UploadTicketResponse>("/media/upload-ticket", {
    originalFilename: file.name,
    contentType: file.type || inferMimeType(file.name),
    fileSize: file.size,
    ...(meta.houseId ? { houseId: meta.houseId } : {}),
    ...(meta.flockId ? { flockId: meta.flockId } : {}),
    ...(meta.sourceType ? { sourceType: meta.sourceType } : {}),
    ...(meta.sourceDataset && meta.sourceDataset.trim()
      ? { sourceDataset: meta.sourceDataset.trim() }
      : {}),
    ...(meta.capturedAt ? { capturedAt: meta.capturedAt } : {}),
  });
}

export function completeMediaUpload(mediaId: string): Promise<MediaFile> {
  return api.post<MediaFile>(`/media/${mediaId}/complete`);
}

export function uploadMediaMultipart(file: File, meta: UploadMediaMeta = {}): Promise<MediaFile> {
  const params = new URLSearchParams();
  if (meta.houseId) params.set("houseId", meta.houseId);
  if (meta.flockId) params.set("flockId", meta.flockId);
  if (meta.sourceType) params.set("sourceType", meta.sourceType);
  if (meta.sourceDataset && meta.sourceDataset.trim()) {
    params.set("sourceDataset", meta.sourceDataset.trim());
  }
  if (meta.capturedAt) params.set("capturedAt", meta.capturedAt);
  const qs = params.toString();
  const path = qs ? `/media?${qs}` : "/media";

  const formData = new FormData();
  formData.append("file", file);
  return api.postForm<MediaFile>(path, formData);
}

/**
 * Tải media theo kiến trúc ADR-004:
 * 1) Ưu tiên xin presigned upload-ticket -> PUT thẳng lên S3/Backblaze B2 -> gọi /complete.
 * 2) Nếu backend đang chạy chế độ MEDIA_STORAGE_TYPE=local (trả BUSINESS_RULE_VIOLATION),
 *    tự động fallback sang multipart POST /api/v1/media.
 */
export async function uploadMediaFile(file: File, meta: UploadMediaMeta = {}): Promise<MediaFile> {
  try {
    const ticket = await createUploadTicket(file, meta);
    const putResponse = await fetch(ticket.uploadUrl, {
      method: "PUT",
      headers: ticket.requiredHeaders,
      body: file,
    });
    if (!putResponse.ok) {
      throw new ApiClientError(
        putResponse.status,
        "UPLOAD_STORAGE_FAILED",
        `Tải tệp lên bộ lưu trữ thất bại (HTTP ${putResponse.status})`,
      );
    }
    return await completeMediaUpload(ticket.mediaId);
  } catch (err) {
    if (err instanceof ApiClientError && err.code === "BUSINESS_RULE_VIOLATION") {
      return uploadMediaMultipart(file, meta);
    }
    throw err;
  }
}

export function fetchMediaContentBlob(mediaId: string): Promise<Blob> {
  return api.getBlob(`/media/${mediaId}/content`);
}

export function createMediaAnalysisJob(
  mediaId: string,
  options: {
    taskType: AnalysisTaskType;
    confidenceThreshold?: number;
    modelName?: string;
  },
): Promise<AnalysisJobCreated> {
  return api.post<AnalysisJobCreated>(`/media/${mediaId}/analysis-jobs`, {
    taskType: options.taskType,
    ...(options.modelName ? { modelName: options.modelName } : {}),
    parameters: {
      confidenceThreshold: options.confidenceThreshold ?? 0.25,
      regionConfig: DEFAULT_VISION_REGIONS,
    },
  });
}

export function fetchAnalysisJob(jobId: string): Promise<AnalysisJob> {
  return api.get<AnalysisJob>(`/analysis-jobs/${jobId}`);
}

export function fetchAnalysisJobResult(jobId: string): Promise<AnalysisJobResult> {
  return api.get<AnalysisJobResult>(`/analysis-jobs/${jobId}/result`);
}

export async function waitForAnalysisJob(
  jobId: string,
  maxAttempts = 20,
  intervalMs = 600,
): Promise<AnalysisJob> {
  let latest = await fetchAnalysisJob(jobId);
  let attempt = 0;
  while (
    (latest.status === "QUEUED" || latest.status === "PENDING" || latest.status === "RUNNING") &&
    attempt < maxAttempts
  ) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    latest = await fetchAnalysisJob(jobId);
    attempt += 1;
  }
  return latest;
}
