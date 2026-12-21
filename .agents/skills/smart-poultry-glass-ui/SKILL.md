---
name: smart-poultry-glass-ui
description: >
  Shared Spatial Glassmorphism Design System for Smart Poultry across Web (apps/web),
  Desktop Electron (apps/desktop), and Android Kotlin/Jetpack Compose (apps/android).
  MUST be read before styling or creating any UI screen, card, modal, navigation bar,
  or status indicator across all 3 client platforms to keep visual identity consistent.
---

# Smart Poultry — Spatial Glassmorphism Design System (Web · Desktop · Android)

Phong cách thống nhất toàn hệ thống: **Spatial Glassmorphism (visionOS-inspired)** với **2 chế độ song song (Light Daylight Glass + Dark Nocturne Glass)**, có chiều sâu 3 lớp kính nổi rõ ràng, ánh sáng nền ấm-ngọc dịu và độ tương phản chữ đạt chuẩn WCAG AA (`>= 4.5:1`).

---

## 0. Quy tắc BẮT BUỘC cho AI Agent (Cross-Platform UI Sync)

- **`apps/web/` là nguồn sự thật về giao diện (Visual Source of Truth).** Mọi sản phẩm cuối (`apps/web`, `apps/desktop`, `apps/android`) phải nhìn cùng một họ sản phẩm, đồng bộ màu sắc, bố cục, nhãn tiếng Việt và trải nghiệm.
- **Trước khi viết hoặc sửa bất kỳ UI nào ở `apps/desktop/` hoặc `apps/android/`, agent BẮT BUỘC phải:**
  1. Đọc toàn bộ file skill này (`.agents/skills/smart-poultry-glass-ui/SKILL.md`).
  2. Đối chiếu token thực tế đang chạy tại `apps/web/src/index.css` và nhãn tiếng Việt chuẩn tại `apps/web/src/api/labels.ts`.
  3. **KHÔNG tự sáng tạo theme mới, bảng màu mới hay thuật ngữ mới** làm lệch với giao diện Web.
- **Checklist đồng bộ 5 điểm bắt buộc kiểm tra trước khi hoàn thành màn hình:**
  - [ ] Hỗ trợ song song cả **Light Daylight Glass** và **Dark Nocturne Glass** (đúng mã màu ở §1).
  - [ ] Có đủ **3 lớp chiều sâu visionOS** (nền ambient có quầng sáng chuyển động mềm → thanh Dock/Topbar kính nổi capsule → thẻ Bento bo góc `22px–26px` có viền phản sáng định hướng trên/trái, thẻ `.glass-spotlight` và nút tròn `.glass-medallion`).
  - [ ] Khớp 1-1 màu sắc & nhãn trạng thái (`Bình thường` / `Cảnh báo` / `Nguy hiểm` / `Trễ` / `Trực tuyến` / `Ngoại tuyến`).
  - [ ] Khớp cấu trúc thông tin với Web: Dashboard KPI + biểu đồ, Giám sát IoT gom theo **Khu vực (`ZONE_A`, `ZONE_B`)**, Điều khiển 3 chế độ (`Thủ công` / `AI hỗ trợ` / `Tự động`), Camera AI Vision, và ẩn/khóa thao tác vượt quyền cho `STAFF`.
  - [ ] Số đo dùng font monospace / `tabular-nums` để không bị nhảy cột khi cập nhật realtime.

---

## 1. Bảng màu cốt lõi (Brand & Semantic Tokens)

| Vai trò | Light Glass (Daylight) | Dark Glass (Nocturne) | Ý nghĩa nghiệp vụ |
|---|---|---|---|
| **Canvas Background** | `#EDF3F0` + ambient emerald/amber/sky mesh | `#070E12` + deep amber/emerald volumetric orbs | Lớp nền không gian phía sau kính |
| **Primary Accent** | `#059669` (Emerald 600) / text `#047857` | `#34D399` (Emerald 400) / warm glow `#F59E0B` | Trạng thái hoạt động, nút chính, sức khỏe đàn |
| **Warm Highlight** | `#D97706` (Brooder Amber 600) | `#FF9D45` (Warm Brooder Amber) | Đèn úm, điểm nhấn ấm, cảnh báo `ATTENTION` |
| **Normal (`NORMAL` / `GOOD`)** | `#057A48` | `#35D07F` | Cảm biến bình thường, thiết bị trực tuyến |
| **Attention (`ATTENTION` / `UNCERTAIN`)** | `#B45309` | `#F5B843` | Cần chú ý, gần ngưỡng cảnh báo |
| **Critical (`CRITICAL` / `BAD`)** | `#DC2626` | `#FF5D5D` | Nguy hiểm, quá nhiệt, lỗi cảm biến |
| **Cold / Info (`COLD`)** | `#0284C7` | `#4CC2FF` | Nhiệt độ thấp, thông tin hệ thống |
| **Primary Text** | `#0F1C18` | `#ECF3F7` | Tiêu đề, số liệu chính |
| **Muted Text** | `#4A5F59` | `#94A8B8` | Nhãn phụ, thời gian, đơn vị |

---

## 2. Hệ thống chiều sâu 3 lớp (Spatial Glass Elevation)

Không bao giờ đặt thẻ phẳng đơn điệu trên nền một màu. Mọi màn hình đều phải tuân thủ 3 lớp độ sâu:

1. **Layer 0 — Atmospheric Backdrop (`.app-ambient-bg`):**
   - Nền gradient nhiều quầng sáng mềm (`radial-gradient` màu hổ phách ấm + ngọc lục bảo + xanh trời dịu) nằm cố định sau lớp kính để tạo hiệu ứng khúc xạ thật khi cuộn.
2. **Layer 1 — Floating Chrome / Sidebar / Shell (`.glass-chrome`):**
   - Light: `rgb(255 255 255 / 0.68)`, `backdrop-filter: blur(24px) saturate(175%)`, viền phản sáng `1px solid rgb(255 255 255 / 0.82)`, đổ bóng mềm nhiều tầng + `inset 0 1px 0 rgb(255 255 255 / 0.9)`.
   - Dark: `rgb(14 23 30 / 0.62)`, `backdrop-filter: blur(26px) saturate(180%)`, viền phản sáng trên/trái `1px solid rgb(255 255 255 / 0.14)`, đổ bóng sâu `0 20px 50px -16px rgb(0 0 0 / 0.65)` + `inset 0 1px 0 rgb(255 255 255 / 0.16)`.
3. **Layer 2 — Elevated Spatial Bento Cards, Spotlights & Medallions (`.glass-surface`, `.glass-spotlight`, `.glass-subtile`, `.glass-medallion`):**
   - Bo góc lớn chuẩn visionOS Spatial Bento: **`22px–26px` (`rounded-2xl` = `1.625rem`)** cho card chính, **`18px–20px` (`.glass-subtile`)** cho ô con bên trong, **`999px` (`rounded-full`)** cho thanh Topbar, pill lọc chuồng, nút tròn `.glass-medallion` và nút hành động.
   - Viền phản sáng định hướng (`border-top-color` sáng hơn cạnh bên/dưới) + `backdrop-filter: blur(26px–30px) saturate(190%–200%)` để ánh sáng từ 2 quầng orb nền khúc xạ sống động qua kính.
   - **UX chuẩn thao tác 1 chạm:** Luôn dùng **Pill chọn chuồng 1 chạm** thay cho dropdown rườm rà khi `<= 6` chuồng; đặt nút chuyển nhanh `Cảm biến ↔ Điều khiển ↔ Camera AI ↔ Cảnh báo` ngay trên thanh điều hướng ngữ cảnh và hỗ trợ tìm nhanh `Ctrl+K`.

---

## 3. Quy tắc Typography, Mật độ & Không gây ngợp

- **Font chữ:** `Be Vietnam Pro` (hoặc `Inter` / `Roboto` trên Android) cho giao diện tiếng Việt; `JetBrains Mono` + `tabular-nums` (`.tabular`) cho mọi số đo nhiệt độ, độ ẩm, NH₃, số lượng gà.
- **Khoảng thở (Whitespace):** Padding tối thiểu `16px–20px` bên trong card; khoảng cách giữa các card `14px–16px`; tránh nhồi quá 4 KPI trên 1 hàng.
- **Tương phản bắt buộc:** Không dùng chữ xám quá mờ trên nền kính; mọi chữ chính phải đạt `>= 4.5:1`, icon/control `>= 3:1` ở cả Light lẫn Dark.
- **Hiệu năng & Accessibility:** Tôn trọng `prefers-reduced-motion: reduce`; có fallback nền bán trong suốt đọc tốt nếu thiết bị không hỗ trợ `backdrop-filter`.

---

## 4. Ánh xạ chuẩn cho 3 nền tảng

### Web (`apps/web/`) & Desktop Electron (`apps/desktop/`)
- Dùng chung trực tiếp token CSS trong `apps/web/src/index.css` và các class `.app-ambient-bg`, `.glass-chrome`, `.glass-surface`, `.glass-group`.
- `apps/desktop` (Electron) bọc trực tiếp bản build của `apps/web` — dùng `titleBarStyle: 'hiddenInset'` (macOS) hoặc cửa sổ tối thiểu `1200×760` để giữ nguyên chiều sâu kính nổi.

### Android (`apps/android/` — Kotlin / Jetpack Compose)
- Dùng **Material 3 `ColorScheme`** ánh xạ 1-1 từ bảng màu ở §1 (`DarkColorScheme` & `LightColorScheme`, hỗ trợ bật/tắt Light/Dark).
- Tạo composable `GlassCard` dùng chung:
  - Bo góc `RoundedCornerShape(18.dp)`.
  - Nền Gradient nền tối/sáng (`Brush.radialGradient` với 2 quầng Emerald & Brooder Amber mờ nhẹ).
  - Card dùng màu bán trong suốt (`Color(0x8F16212C)` ở Dark / `Color(0xA6FFFFFF)` ở Light) + `BorderStroke(1.dp, Brush.linearGradient(listOf(Color.White.copy(0.24f), Color.White.copy(0.06f))))` tạo viền phản sáng giống hệt Web/Desktop (trên Android 12+ API 31+ có thể kết hợp `RenderEffect.createBlurEffect` cho lớp backdrop nhẹ, fallback nền bán trong suốt mượt ở API thấp hơn).
- Mọi badge trạng thái (`Bình thường`, `Cảnh báo`, `Nguy hiểm`, `Trễ`) dùng chung màu sắc & nhãn tiếng Việt với `apps/web/src/api/labels.ts`.
