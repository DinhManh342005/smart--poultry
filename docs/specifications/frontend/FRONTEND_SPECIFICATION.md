# DOC-08 — Frontend Specification

## 1. Role 🎭

React + TypeScript Web is the primary MVP client. It consumes Backend APIs and does not implement authoritative business rules, permission decisions or automatic-control logic.

Android and Desktop are later clients:
- Android: Kotlin app focused on monitoring, alerts, flock overview and authorized control.
- Desktop: Electron wrapper of the Web UI; avoid duplicating business logic.

## 2. Main navigation 🧭

1. Dashboard
2. Farm & Houses
3. Flocks
4. IoT Monitoring
5. Camera & AI Analysis
6. AI Insights
7. Alerts
8. Device Control
9. Care & Knowledge
10. Reports
11. User / Administration (role-dependent)

## 3. Screen requirements 📱

### Dashboard
- Farm/house/flock summary.
- Current sensor values with freshness/quality indicators.
- Active device states.
- Open alerts and severity.
- Latest AI analysis and prediction.
- Data-source labels.

### Farm & House
- Farm list/detail.
- House list/detail.
- Device and sensor assignment.
- Configured threshold/policy summary.

### Flocks
- Flock list and status.
- Create/edit flock.
- Flock detail with age, stage, count and history.
- Daily feed/water/care records.
- Visible simulation date when demo time is being used.

### IoT Monitoring
- Latest values.
- Time-series chart and range filter.
- Sensor online/stale/offline/error status.
- Clearly distinguish data-quality issue from environmental threshold warning.

### Camera & AI
- Media upload and source metadata.
- Analysis type selection.
- Job state: queued/running/succeeded/failed.
- Annotated frame/video preview.
- Detection count per frame and region distribution.
- Model/version and limitations.

### AI Insights
- Anomaly, forecast, risk and recommendation.
- Show supporting measurements, timestamps and model version.
- Display uncertainty/limitations where returned.
- No diagnosis or medication instruction.

### Alerts
- Filter by status, severity, house and date.
- Detail view with evidence.
- Acknowledge and update status.
- Show who handled it and when.

### Device Control
- Current mode: MANUAL / AI_ASSISTED / AUTOMATIC.
- Current device state.
- Manual command controls.
- AI recommendation acceptance/rejection.
- Automatic policy summary and enable/disable control.
- Safety/connection status.
- Command history and manual override.

### Care & Knowledge
- Schedules, records and reminders.
- Curated information with source and updated date.
- Clear disclaimer for veterinary guidance.

### Reports
- Flock timeline.
- Environment trend.
- Feed/water records.
- Alerts and control history.
- AI experiment summaries where authorized.

## 4. UI state handling 🔄

Every data-driven screen must support:
- Loading.
- Empty state.
- Error state with retry where safe.
- Stale data state.
- Permission denied.
- Partial data.
- Simulated/public/inferred source labels.

For async analysis:
- Do not block the page waiting for completion.
- Poll or refresh job status using a bounded strategy.
- Allow navigation away and return to the job.
- Do not show a result until job state is SUCCEEDED and result schema is valid.

## 5. UX and safety 🛡️

- Automatic mode must be visually unmistakable and show the active policy.
- Manual override must be accessible to authorized users.
- Disable command controls when device is unavailable or state is unknown, unless an explicitly safe recovery action is supported.
- Confirm high-impact actions.
- Never imply an AI recommendation has been executed before Backend confirms command outcome.
- Label simulated data persistently, not only in a tooltip.

## 6. Frontend structure proposal 🏗️

```text
src/
├── app/
├── components/
├── features/
│   ├── auth/
│   ├── dashboard/
│   ├── farms/
│   ├── flocks/
│   ├── iot/
│   ├── media-ai/
│   ├── alerts/
│   ├── control/
│   ├── care/
│   └── reports/
├── services/
├── hooks/
├── types/
├── routes/
└── utils/
```

Use feature-based organization. Keep API client/types separate from UI components. Avoid duplicating API contract types manually where generated OpenAPI types become available.

## 7. Accessibility and responsive behavior ♿

- Use semantic controls and labels.
- Do not encode severity only by color.
- Charts need labels/legends and accessible summaries.
- Layout should remain usable at laptop and tablet widths.
- Mobile-specific UX belongs primarily to Android phase; Web should still avoid broken narrow layouts.

## 8. Frontend Definition of Done ✅

- All states implemented.
- API errors surfaced clearly.
- Role-based UI visibility is consistent with Backend authorization (but not a substitute for it).
- No fake success state.
- Simulated/public/AI-inferred data visibly labeled.
- Critical flows tested manually or automatically.

## 9. Quy ước lập trình — React / TypeScript ⚛️💙

**Trạng thái:** `PROPOSED` — Tech Lead duyệt trước khi dùng làm điều kiện review bắt buộc. Không thay thế [DOC-00](../../00_PROJECT_GUIDE.md) hay [DOC-10](../../operations/LOCAL_DEVELOPMENT.md).

### 1. Runtime và dependency 📦

- Node 22 LTS (Docker dùng `node:22-alpine`); ghi version trong `package.json` (`engines`) khi cần.
- Package manager: **npm** (`package-lock.json` được commit). Không trộn pnpm/yarn trong cùng repo.
- React 18, Vite 6, TypeScript 5.6; `"type": "module"`.
- Thêm dependency phải nêu lý do và kích thước bundle; ưu tiên thư viện nhỏ, tree-shakeable. Không thêm UI kit nặng khi chưa có quyết định thiết kế.
- `dependencies` chỉ chứa thứ chạy ở runtime; công cụ build/test/lint đặt trong `devDependencies`.

### 2. TypeScript 📘

- `strict: true` bắt buộc; không tắt bằng `// @ts-ignore`. Nếu bất khả kháng dùng `// @ts-expect-error` kèm lý do.
- Không dùng `any`; dùng `unknown` rồi narrow. Không `as` để ép kiểu dữ liệu từ API — phải validate.
- `noUncheckedIndexedAccess` và `exactOptionalPropertyTypes` khuyến nghị bật.
- Type dùng chung đặt ở `src/types/`; type của API sinh từ OpenAPI khi có, không viết tay trùng lặp.
- `import type { X } from ...` cho type-only import.
- Enum ưu tiên union literal (`type AlertStatus = "OPEN" | ...`) hơn `enum` runtime.

### 3. Đặt tên 🏷️

| Thành phần | Quy ước | Ví dụ |
|---|---|---|
| Thư mục feature | kebab-case | `features/media-ai/` |
| Component | PascalCase, file = tên component | `SensorCard.tsx` |
| Hook | `use` + camelCase | `useTelemetry.ts`, `useAlerts.ts` |
| Hàm / biến | camelCase | `fetchFlockDetail`, `isStale` |
| Hằng số | UPPER_SNAKE | `MAX_PAGE_SIZE` |
| Type / Interface | PascalCase, **không** prefix `I` | `FlockDetail`, `AlertFilters` |
| Props type | `<Component>Props` | `SensorCardProps` |
| API client | `<domain>Api` | `flockApi`, `alertApi` |
| Query key | mảng const | `["flocks", houseId]` |
| Test file | `<Tên>.test.tsx` | `SensorCard.test.tsx` |
| CSS module | `<Component>.module.css` | `SensorCard.module.css` |

- Boolean: tiền tố `is/has/can/should`; handler prop: `on<Event>`; hàm xử lý: `handle<Event>`.
- Field JSON giữ **camelCase** theo [API Contract](../../contracts/api/API_CONTRACT.md); không tự đổi tên khi map.
- Giữ thuật ngữ domain gốc: `flock`, `house`, `telemetry`, `alert`, `control`, `policy`.

### 4. Cấu trúc thư mục (bắt buộc) 📂

```text
apps/web/src/
├── app/                 # providers, router, layout gốc
├── features/<domain>/   # code theo miền nghiệp vụ
│   ├── components/
│   ├── hooks/
│   ├── api/
│   ├── types.ts
│   └── index.ts         # public API của feature
├── components/          # UI dùng chung, không biết nghiệp vụ
├── services/            # http client, interceptor, config
├── hooks/               # hook dùng chung
├── types/               # type toàn cục
├── routes/              # định nghĩa route
└── utils/               # hàm thuần
```

Quy tắc:
- Feature **không** import trực tiếp file nội bộ của feature khác; chỉ import qua `features/<x>/index.ts`.
- `components/` dùng chung không import từ `features/`.
- `utils/` chỉ hàm thuần, không side effect, không import React.
- Không tạo `helpers.ts`/`misc.ts` gom tạp; đặt hàm cạnh nơi dùng.
- Một component một file; file > 200 dòng nên tách.

### 5. Component 🧩

```tsx
type SensorCardProps = {
  readonly label: string;
  readonly value: number | null;
  readonly quality: SensorQuality;
  readonly onSelect?: (sensorId: string) => void;
};

export function SensorCard({ label, value, quality, onSelect }: SensorCardProps) {
  if (value === null) {
    return <EmptyState message={`Chưa có dữ liệu ${label}`} />;
  }
  return (
    <section aria-label={label}>
      <h3>{label}</h3>
      <p>{formatMeasurement(value)}</p>
      <QualityBadge quality={quality} />
    </section>
  );
}
```

- Function component + named export; **không** `default export` cho component (trừ `App`).
- Props là `type` readonly; không nhận `any`.
- Không viết logic nghiệp vụ trong component; tính toán đặt ở hook/selector/util.
- Không `useEffect` để biến đổi state dẫn xuất — tính trực tiếp khi render hoặc `useMemo`.
- `useEffect` chỉ cho side effect thật (fetch, subscription, DOM); luôn có cleanup.
- Key trong list là ID ổn định; **không** dùng index khi list thay đổi thứ tự.
- Không `dangerouslySetInnerHTML` trừ nội dung đã sanitize và có lý do.
- Tránh `React.FC`; khai báo props tường minh.
- Điều kiện render dùng early return; tránh lồng ternary sâu.

### 6. State và data fetching 🔄

- State cục bộ: `useState`/`useReducer`. Không đưa state server vào global store.
- Server state: một lớp query (TanStack Query hoặc tương đương) khi được duyệt; hiện tại dùng hook `use<Domain>` bọc `fetch` trong `features/<x>/api/`.
- Không `fetch` trực tiếp trong component; mọi call đi qua `api/`.
- Query key theo mẫu `["<domain>", ...params]`; invalidate sau mutation.
- Không optimistic update cho hành vi điều khiển thiết bị hoặc lệnh an toàn — chỉ cập nhật UI sau khi Backend xác nhận.
- Không lưu token trong `localStorage` nếu chưa có quyết định bảo mật; ưu tiên cookie httpOnly khi Backend hỗ trợ.

### 7. Lớp API client 🌐

```ts
export async function fetchFlockDetail(flockId: string): Promise<FlockDetail> {
  const response = await http.get(`/api/v1/flocks/${flockId}`);
  if (!response.ok) {
    throw await toApiError(response);
  }
  return flockDetailSchema.parse(await response.json());
}
```

- Base URL lấy từ config (`import.meta.env`), mặc định `/api/v1` qua proxy.
- Một `http` wrapper xử lý: base URL, header, timeout (`AbortController`), parse error envelope.
- Response phải validate schema (Zod hoặc tương đương) trước khi dùng; không tin `response.json()` là đúng type.
- Lỗi map sang `ApiError { code, message, details }` theo [API Contract](../../contracts/api/API_CONTRACT.md); UI hiển thị `message` thân thiện, log `code`.
- Không hardcode URL tuyệt đối; không gọi AI Service trực tiếp từ browser.
- Không retry mù các mutation; chỉ retry GET idempotent với backoff giới hạn.

### 8. UI state bắt buộc 🖼️

Mọi màn hình có dữ liệu phải render đủ: `loading`, `empty`, `error` (có retry an toàn), `stale`, `permission-denied`, `partial`.
- Không hiển thị số `0` thay cho "không có dữ liệu"; phân biệt `null` và `0`.
- Không hiển thị kết quả AI trước khi job `SUCCEEDED` và schema hợp lệ.
- Nhãn nguồn dữ liệu (`SIMULATED`, `REAL_OBSERVATION`, `AI_INFERENCE`, `PUBLIC_DATASET`) hiển thị cạnh dữ liệu, không chỉ tooltip.
- Trạng thái `AUTOMATIC` phải nổi bật và hiển thị policy đang áp dụng.

### 9. Accessibility ♿

- Dùng HTML semantic (`button`, `nav`, `main`, `table`), không `div` + `onClick` cho hành vi tương tác.
- Mọi input có `label` liên kết; icon-only button có `aria-label`.
- Không truyền đạt severity chỉ bằng màu; kèm text/icon.
- Focus visible; không `outline: none` mà không thay thế.
- Chart có `aria-label`/bảng tóm tắt thay thế.
- Form báo lỗi gắn với field qua `aria-describedby`.

### 10. Styling 🎨

- Ưu tiên CSS Module hoặc giải pháp đã chọn; không inline style cho layout phức tạp.
- Không hardcode màu/typography rải rác; dùng token (`--color-*`, `--space-*`) khai báo một chỗ.
- Class name kebab-case; không style theo `#id`.
- Không dùng `!important` trừ override thư viện ngoài, kèm comment.
- Layout dùng `flex`/`grid`; kiểm tra ở 1024px và 768px.

### 11. Format và lint ✨🧹

- `eslint` (flat config `eslint.config.js`) + `typescript-eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh`.
- `prettier` cho format; `.prettierrc` chốt `printWidth: 100`, `semi: true`, `singleQuote: false`, `trailingComma: "all"`.
- `npm run lint` = `eslint . --max-warnings 0`; `npm run format` = `prettier --write .`.
- Không tắt rule bằng `eslint-disable` không kèm lý do; không commit code còn warning.
- Thứ tự import: builtin → external → internal (`@/`) → relative; để eslint quản lý.
- Không để `console.log` trong code merge; dùng logger/telemetry có kiểm soát.

### 12. Test ✅

- `vitest` + Testing Library; môi trường `jsdom`.
- Test theo hành vi người dùng (`getByRole`, `getByLabelText`), hạn chế `data-testid`.
- Mỗi test: arrange → act → assert; một hành vi mỗi test.
- Mock ở biên (`api/`), không mock component con.
- Test bắt buộc cho: form validation, error/empty/loading state, hành vi điều khiển (xác nhận trước khi gửi lệnh).
- Không snapshot toàn trang; snapshot nhỏ hoặc bỏ.
- Không `waitFor` với timeout dài; dùng `findBy*`.
- Test phải chạy offline, không gọi mạng thật.

### 13. Build và cấu hình 🏗️

- Biến môi trường expose ra client phải có prefix `VITE_`; **không** đặt secret trong biến `VITE_*`.
- `npm run build` = `tsc -b && vite build`; build phải sạch type error.
- Không commit `dist/`; không sửa tay file trong `node_modules/`.
- `index.html` chỉ chứa mount point và meta cần thiết.

### 14. Checklist review nhanh 📋

- [ ] Đúng cấu trúc feature, không import xuyên feature qua file nội bộ.
- [ ] Không `any`, không `@ts-ignore`; response được validate.
- [ ] Đủ loading/empty/error/stale/permission state.
- [ ] Không fake success; lệnh điều khiển chờ Backend xác nhận.
- [ ] Nhãn nguồn dữ liệu hiển thị.
- [ ] `npm run lint` + `npm test` + `npm run build` pass.
- [ ] Docs/contract cập nhật nếu hành vi đổi.