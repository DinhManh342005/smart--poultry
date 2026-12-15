# Media → AI End-to-End Test Plan

## Objective

Verify that an authenticated user can upload an image or video directly to
Backblaze B2 (S3-compatible object storage), finalize media metadata in Backend,
start an AI analysis job, let the AI Service (authenticated via
`X-AI-Internal-Token`) download the object through a short-lived presigned GET
URL, and persist a validated analysis result without a shared filesystem.

This plan covers the selected Backblaze B2 + 2-Phase Runtime architecture from
`docs/decisions/ADR-004-media-storage.md`.

## Scope

In scope:

- Backend authorization and upload-ticket creation (`POST /api/v1/media/upload-ticket`).
- Direct browser/client `PUT` upload to Backblaze B2 (including CORS preflight).
- Upload completion and S3 `HeadObject` verification (`POST /api/v1/media/{mediaId}/complete`).
- Media metadata persistence (`status: PENDING -> READY`).
- Media download redirect (`GET /api/v1/media/{mediaId}/content` -> `302` presigned GET in S3 mode).
- Analysis job state transitions (`QUEUED -> RUNNING -> SUCCEEDED | FAILED`).
- Backend → AI Service HTTP call with `X-AI-Internal-Token` authentication.
- Presigned GET URL download by AI Service and temporary file cleanup.
- AI image/video processing with bounded frame sampling.
- Job result persistence and failure handling.

Out of scope:

- Full Web UI visual design.
- Android/Desktop clients.
- Automatic actuator control and real hardware.
- Model accuracy/release evaluation.
- Production-scale load testing.

## Test environments

### 1. Unit and contract tests (CI, offline)

- Run in CI without external network.
- Mock `MediaStorage` (S3/B2) and AI HTTP boundaries.
- Validate request/response schemas, `PENDING -> READY` guards, and
  `X-AI-Internal-Token` validation.

### 2. B2 / S3 integration test

- Use a dedicated test B2 bucket (`smart-poultry-media-test`) and dedicated
  scoped Application Key (prefix `media/`), or a local MinIO container in CI.
- Never use production/dev credentials.
- Clean up uploaded test objects after each run.

### 3. Local Compose / VPS E2E test (Real B2 + Real AI)

- Run Backend, MySQL, and AI from `infra/compose.yaml` with
  `MEDIA_STORAGE_TYPE=s3` pointing to the Backblaze B2 bucket (optionally
  exposed via ngrok `:8080` in Phase 1 or Caddy HTTPS on a single VPS in Phase 2).
- Run AI Service with real YOLO weights and `AI_INTERNAL_TOKEN` set.
- Do not rely on a shared media volume between Backend and AI.
- Use a real image and a real short video fixture.

## Required test data

| Fixture | Purpose |
|---|---|
| `valid-image.jpg` | Valid image, below 50 MB |
| `valid-video.mp4` | Short video, below 50 MB and below 300 seconds |
| `wrong-type.txt` | Unsupported extension/content type |
| `oversized.bin` | Payload above the 50 MB limit |
| `corrupt-image.jpg` | Valid `.jpg` extension but invalid image bytes |

Fixtures must have known provenance (`PUBLIC_DATASET` or `SIMULATED`) and must
not be represented as real farm observations.

## Test cases

### TC-MEDIA-001 — Authorized upload ticket

Given an authenticated `FARM_MANAGER`, when `POST /api/v1/media/upload-ticket`
is called with valid metadata, then Backend returns `mediaId`, `objectKey`,
`uploadUrl`, `requiredHeaders`, and `expiresAt`.

Assertions:

- `objectKey` matches `media/{mediaId}/original.<ext>`.
- `expiresAt` is within the configured TTL (default 15 minutes).
- `uploadUrl` is signed for `PUT` on that exact key and `Content-Type`.
- No B2 `applicationKey` / secret is returned.
- MySQL contains a `media_files` record with `status = PENDING`.

### TC-MEDIA-002 — Direct B2 upload, CORS, and completion

Given a valid upload ticket, when the client executes `PUT` to B2 and calls
`POST /api/v1/media/{mediaId}/complete`, then Backend verifies the object via
`HeadObject` and marks the record `READY`.

Assertions:

- CORS preflight (`OPTIONS`) from allowed Web origin succeeds against B2.
- B2 object exists at `objectKey` with size <= 50 MB and matching MIME type.
- Calling `complete` before uploading returns a typed validation/not-found error
  and leaves status `PENDING`.
- After valid upload + `complete`, MySQL record transitions to `READY` and
  preserves `sourceType`, `sourceDataset`, `houseId`, `flockId`.

### TC-MEDIA-003 — Unauthorized or invalid upload

Given an unauthenticated user, unauthorized role (`VIEWER`), or invalid file
metadata, when requesting an upload ticket or completion, the request is
rejected without creating a `READY` media record.

Cover: missing/invalid JWT, `VIEWER` role, unsupported extension, MIME mismatch,
size > 50 MB, non-existent `mediaId`, calling analysis job on `PENDING` media.

### TC-MEDIA-004 — Authorized media download (`302` presigned GET)

Given a `READY` media record in S3/B2 mode, when an authenticated user calls
`GET /api/v1/media/{mediaId}/content`, Backend returns `302 Found` with a
short-lived presigned GET `Location` header, and downloading that URL returns
the exact uploaded bytes.

### TC-MEDIA-005 — Internal AI token authentication

Given `AI_INTERNAL_TOKEN` is configured on AI Service:

- A request to `POST /internal/v1/vision/detect` without `X-AI-Internal-Token`
  or with a wrong token is rejected with `401 Unauthorized`.
- A request from Backend with the matching `X-AI-Internal-Token` is accepted.

### TC-MEDIA-006 — Real image analysis (B2 → Local AI)

Given a `READY` image in B2, when `POST /api/v1/media/{mediaId}/analysis-jobs`
is called for `DETECTION`, Backend generates a presigned GET URL and calls AI
Service with `X-AI-Internal-Token`.

Assertions:

- Job transitions `QUEUED -> RUNNING -> SUCCEEDED`.
- AI response envelope includes `request_id`, `task_type`, `model_name`,
  `model_version`, `generated_at`, `result_schema_version`, `result`,
  `warnings`.
- `countPerFrame`, `detections`, `mediaWidth`, `mediaHeight` are persisted.
- Temporary downloaded file on AI host is deleted after processing.
- Source label (`PUBLIC_DATASET` / `SIMULATED` / `REAL_OBSERVATION`) is
  preserved.

### TC-MEDIA-007 — Real short-video analysis (B2 → Local AI)

Given a `READY` short video in B2, when a `DETECTION` job runs, AI samples
bounded frames and persists the result.

Assertions:

- Video duration <= 300 seconds; sampled frames <= `max_frames_per_video`.
- `countPerFrame` is per sampled frame (not unique flock count).
- `sampledFrameStats` and `regionDistribution` are persisted when configured.
- Temporary downloaded video file is deleted after processing.

### TC-MEDIA-008 — B2 unavailable or missing object

Given B2 is unreachable or the object was deleted from B2, when analysis runs,
the job transitions to `FAILED` with a safe truncated error message and no fake
`SUCCEEDED` result.

### TC-MEDIA-009 — Local AI / tunnel offline

Given the local AI Service or HTTPS tunnel is unreachable, when a job is
created, Backend marks the job `FAILED` (`AI_SERVICE_UNAVAILABLE`), creates no
fake result and no actuator command, while non-AI endpoints continue working.

### TC-MEDIA-010 — Expired presigned GET URL

Given an expired presigned GET URL, when AI Service attempts to download the
object, AI returns a typed `MediaProcessingError` and Backend marks the job
`FAILED`.

### TC-MEDIA-011 — Corrupt media content

Given `corrupt-image.jpg` (valid extension, invalid image bytes), when AI
processes it, AI returns `MediaProcessingError` and Backend marks the job
`FAILED`.

### TC-MEDIA-012 — Cleanup and retention

Test cleanup removes the test object from B2 and leaves no orphan test objects
in the test bucket.

## Evidence to capture

For each real E2E run, record:

- Test run ID and UTC timestamp.
- B2 bucket name and `objectKey`.
- Media fixture name and SHA-256.
- `sourceType` and Backend `jobId`.
- AI `model_name` / `model_version` and `result_schema_version`.
- Job status timeline (`QUEUED -> RUNNING -> SUCCEEDED/FAILED`).
- Whether the run used real B2, real tunnel, and real AI inference (vs mock).

## Test execution matrix

| Test level | Storage (B2/S3) | AI Service | Expected evidence |
|---|---|---|---|
| Unit | Mock | Mock | Validation, state machine, token auth |
| Contract | Mock | Mock | JSON schema & error envelope |
| S3/B2 integration | Real B2 test bucket (or MinIO) | Mock | Presigned PUT/GET, `HeadObject`, expiry |
| AI integration | Local HTTP fixture URL | Real AI | Download, inference, temp cleanup, token check |
| Real B2 + AI E2E | Real B2 bucket | Real AI (Compose / host GPU / VPS) | Full upload → job → persisted result |
