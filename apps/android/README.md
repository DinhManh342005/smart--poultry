# Smart Poultry — Ứng dụng Android (`apps/android/`)

Ứng dụng Android viết bằng **Kotlin + Jetpack Compose + Material 3**, áp dụng đồng bộ hệ thống thiết kế **Spatial Glassmorphism (Light Daylight Glass & Dark Nocturne Glass)** từ [`.agents/skills/smart-poultry-glass-ui/SKILL.md`](../../.agents/skills/smart-poultry-glass-ui/SKILL.md) và bảng nhãn tiếng Việt chuẩn từ `apps/web/src/api/labels.ts`.

## Thông số SDK & Build Variants

- **Package / Application ID:** `vn.edu.smartpoultry.android`
- **Compile SDK / Target SDK:** API `35` (Android 15)
- **Min SDK:** API `26` (Android 8.0)
- **JVM / Kotlin:** JDK 17, Kotlin `2.0.21`, AGP `8.7.3`, Gradle `8.9`, Compose BOM `2024.12.01`
- **Build Variants:**
  - `debug`: mặc định trỏ tới `http://10.0.2.2:8080/api/v1` (Android Emulator nối thẳng Backend Docker trên máy host).
  - `release`: trỏ tới URL production cấu hình qua `BuildConfig.DEFAULT_API_BASE_URL` (có thể đổi trực tiếp trên màn hình Đăng nhập).

## Các màn hình đã triển khai (`P3-TV3-01` & `P3-TV3-02`)

1. **Đăng nhập & Cấu hình Server (`LoginScreen`):** gọi `POST /api/v1/auth/login`, lưu JWT bằng `EncryptedSharedPreferences`, chọn nhanh URL `Emulator` / `Tunnel HTTPS`, nút điền nhanh tài khoản dev (`admin`/`manager`/`staff`) và tự đăng xuất về Login khi nhận `401 UNAUTHORIZED`.
2. **Bảng điều khiển & Danh sách Chuồng (`DashboardScreen`):** KPI tổng quan dạng `GlassSpotlightCard`, danh sách chuồng lọc đúng theo `user_house_assignments` cho `STAFF`, hiển thị nhiệt độ/độ ẩm/NH₃ mới nhất theo từng Zone (`ZONE_A`, `ZONE_B`).
3. **Giám sát IoT & Cảnh báo (`IotAlertsScreen`):** chọn chuồng 1 chạm (`HousePillSelector`), nhóm chỉ số theo Zone với font `tabular-nums`, danh sách cảnh báo kèm nút **Xác nhận** (`acknowledge`) và **Đã xử lý** (`RESOLVED`).
4. **Điều khiển thiết bị (`ControlScreen`):** xem chế độ (`Thủ công` / `AI hỗ trợ` / `Tự động`), gửi lệnh tốc độ/tắt quạt (`ADMIN` / `FARM_MANAGER`; khóa/ẩn với `STAFF`), duyệt khuyến nghị AI (`Chấp nhận` / `Từ chối`) và theo dõi trạng thái `ACKNOWLEDGED`.
5. **Camera & AI Vision (`CameraVisionScreen`):** tải ảnh bảo mật bằng `Coil` + `OkHttp` Bearer token (không gọi `/content` với media `PENDING`/`FAILED`), kích hoạt job YOLO/DBSCAN và hiển thị số gà + cụm tụ đàn.

## Hướng dẫn Build & Chạy thử

1. Cài **Android Studio** (tự kèm Android SDK API 35, JDK 17 và Android Emulator AVD).
2. Mở thư mục `apps/android/` trong Android Studio → chờ Gradle Sync hoàn tất.
3. Hoặc chạy từ dòng lệnh (khi máy đã có `ANDROID_HOME` và Gradle Wrapper):
   ```bash
   cd apps/android
   ./gradlew testDebugUnitTest assembleDebug
   ```
4. Khởi động Backend Docker ở máy host (`docker compose -f infra/compose.yaml up -d`) rồi bấm **Run** trên Android Emulator (dùng sẵn địa chỉ `http://10.0.2.2:8080/api/v1`).

## Cài đặt cho người dùng cuối (GitHub Releases)

1. Mở trang **GitHub Releases** của dự án trên điện thoại Android và tải **`Smart-Poultry-Android-v1.0.0.apk`**.
2. Bật quyền cài đặt từ nguồn không xác định (khi Android hỏi), cài ứng dụng và mở **Smart Poultry**.
3. Tại màn hình Đăng nhập, chọn chip **`LAN Wi-Fi`** (`http://<IP-máy-chủ>:8080/api/v1`) hoặc **`Tunnel HTTPS`** (`https://<domain>.trycloudflare.com/api/v1`) — không cần build lại ứng dụng.
