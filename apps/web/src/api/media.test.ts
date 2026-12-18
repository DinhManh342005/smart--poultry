import { afterEach, describe, expect, it, vi } from "vitest";
import { setAuthToken } from "./client";
import {
  buildMediaListPath,
  createMediaAnalysisJob,
  DEMO_VISION_PAYLOADS,
  fetchAnalysisJobResult,
  fetchMediaList,
  isMediaReady,
  parseVisionResult,
  uploadMediaFile,
  waitForAnalysisJob,
} from "./media";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("media & vision api", () => {
  it("isMediaReady chỉ cho phép READY (hoặc bản ghi cũ không có status), chặn PENDING và FAILED", () => {
    expect(isMediaReady({ status: "READY" })).toBe(true);
    expect(isMediaReady({})).toBe(true);
    expect(isMediaReady({ status: "PENDING" })).toBe(false);
    expect(isMediaReady({ status: "FAILED" })).toBe(false);
    expect(isMediaReady(null)).toBe(false);
  });

  it("dựng query danh sách media đúng tham số", () => {
    expect(buildMediaListPath({})).toBe("/media");
    expect(
      buildMediaListPath({ houseId: "h-a", sourceType: "USER_UPLOAD", page: 0, size: 20 }),
    ).toBe("/media?houseId=h-a&sourceType=USER_UPLOAD&page=0&size=20");
  });

  it("chuẩn hoá kết quả YOLO bbox tâm [0..1], phân bố 3 vùng và cụm DBSCAN", () => {
    const parsedA = parseVisionResult(DEMO_VISION_PAYLOADS["demo-media-a1"]);
    expect(parsedA.totalCount).toBe(10);
    expect(parsedA.regions.map((r) => r.count)).toEqual([3, 4, 3]);
    expect(parsedA.clusters.length).toBe(0);

    const parsedB = parseVisionResult(DEMO_VISION_PAYLOADS["demo-media-b1"]);
    expect(parsedB.clusters.length).toBe(1);
    expect(parsedB.clusters[0]?.memberCount).toBe(7);
  });

  it("hỗ trợ luồng presigned S3/B2 3 bước (upload-ticket -> PUT -> complete)", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        calls.push(`${init?.method ?? "GET"} ${url}`);
        if (url.endsWith("/media/upload-ticket")) {
          return Promise.resolve(
            jsonResponse({
              success: true,
              data: {
                mediaId: "m-s3-1",
                objectKey: "media/m-s3-1/original.png",
                uploadUrl:
                  "https://s3.us-west-004.backblazeb2.com/bucket/media/m-s3-1/original.png",
                requiredHeaders: { "Content-Type": "image/png" },
                expiresAt: "2026-12-16T00:15:00Z",
                status: "PENDING",
              },
            }),
          );
        }
        if (url.startsWith("https://s3.us-west-004.backblazeb2.com/")) {
          return Promise.resolve(new Response(null, { status: 200 }));
        }
        if (url.endsWith("/media/m-s3-1/complete")) {
          return Promise.resolve(
            jsonResponse({
              success: true,
              data: {
                id: "m-s3-1",
                originalFilename: "coop.png",
                mediaType: "IMAGE",
                mimeType: "image/png",
                fileSize: 4,
                storageProvider: "S3",
                status: "READY",
                sourceType: "USER_UPLOAD",
                createdAt: "2026-12-16T00:00:00Z",
              },
            }),
          );
        }
        return Promise.resolve(jsonResponse({ success: true, data: {} }));
      }),
    );

    const file = new File([new Uint8Array([137, 80, 78, 71])], "coop.png", { type: "image/png" });
    const uploaded = await uploadMediaFile(file, { houseId: "h-a", sourceType: "USER_UPLOAD" });
    expect(uploaded.id).toBe("m-s3-1");
    expect(uploaded.storageProvider).toBe("S3");
    expect(calls).toEqual([
      "POST /api/v1/media/upload-ticket",
      "PUT https://s3.us-west-004.backblazeb2.com/bucket/media/m-s3-1/original.png",
      "POST /api/v1/media/m-s3-1/complete",
    ]);
  });

  it("tự động fallback sang multipart khi backend ở chế độ LOCAL, tạo job và chờ SUCCEEDED", async () => {
    const calls: string[] = [];
    let pollCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        calls.push(`${init?.method ?? "GET"} ${url}`);
        if (url.endsWith("/media/upload-ticket")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                success: false,
                error: {
                  code: "BUSINESS_RULE_VIOLATION",
                  message: "Direct presigned upload tickets require S3/Backblaze B2 storage mode",
                },
              }),
              { status: 422 },
            ),
          );
        }
        if (url.endsWith("/analysis-jobs/j1")) {
          pollCount += 1;
          const status = pollCount < 2 ? "RUNNING" : "SUCCEEDED";
          return Promise.resolve(jsonResponse({ success: true, data: { id: "j1", status } }));
        }
        return Promise.resolve(
          jsonResponse({ success: true, data: { jobId: "j1", content: [], result: {} } }),
        );
      }),
    );

    await fetchMediaList({ houseId: "h-a", page: 0, size: 10 });
    const file = new File([new Uint8Array([137, 80, 78, 71])], "coop.png", { type: "image/png" });
    await uploadMediaFile(file, { houseId: "h-a", sourceType: "USER_UPLOAD" });
    await createMediaAnalysisJob("m1", { taskType: "DETECTION" });
    const job = await waitForAnalysisJob("j1", 5, 10);
    expect(job.status).toBe("SUCCEEDED");
    await fetchAnalysisJobResult("j1");

    expect(calls).toEqual([
      "GET /api/v1/media?houseId=h-a&page=0&size=10",
      "POST /api/v1/media/upload-ticket",
      "POST /api/v1/media?houseId=h-a&sourceType=USER_UPLOAD",
      "POST /api/v1/media/m1/analysis-jobs",
      "GET /api/v1/analysis-jobs/j1",
      "GET /api/v1/analysis-jobs/j1",
      "GET /api/v1/analysis-jobs/j1/result",
    ]);
  });
});
