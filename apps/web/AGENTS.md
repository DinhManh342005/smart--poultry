# AGENTS.md — Smart Poultry Web (React + Vite)

## Design system (đã chốt với người dùng)

- Hướng A "Phòng giám sát chuồng trại" — hero = sơ đồ trại, màu = nhiệt độ.
- Màu chủ = vàng đèn úm (amber); KHÔNG dùng xanh lá mặc định (sai ẩn dụ chăn nuôi).
- Màu ngữ nghĩa theo nhiệt độ: bình thường / chú ý / nguy hiểm / dưới ngưỡng.
- Sáng + tối (mặc định tối, lưu localStorage key `sp-theme`).
- Token đầy đủ: xem `src/tokens.css` (hoặc Tailwind theme). Không hardcode hex/rgb trong component.

## UI rules (bắt buộc)

### Khoảng cách & kích thước
- Spacing chỉ dùng bội số 4: 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96.
- Bán kính: 1 thang duy nhất (0/6/10/16/999); cấm mỗi card một kiểu.
- Gap giữa group ≥ 2× gap giữa item trong group.

### Màu & chữ
- Màu chỉ lấy từ theme token; cấm hex/rgb/hsl viết tay trong component.
- Contrast chữ ≥ 4.5:1 (AA), chữ lớn ≥ 3:1; kiểm bằng `check_design` / Playwright.
- Type scale đúng 5–6 bậc, mỗi bậc 1 vai trò; tối đa 2 họ font.
- Tiếng Việt render đúng dấu — test chuỗi "ẬƠỮẢẪ".

### Trạng thái & nội dung
- Mọi màn dữ liệu có đủ 4 trạng thái: loading / empty / error / data.
- Empty state nói được "nên làm gì tiếp", không chỉ "Chưa có dữ liệu".
- Không Lorem ipsum, không ảnh placeholder, không nút giả; text Việt có dấu.

### A11y & bàn phím
- Control bấm được là `button`/`a`/`input` thật — không `div` + `onClick`.
- Focus ring rõ (≥2px), không `outline: none` không thay thế.
- Icon-only có `aria-label`; ảnh có `alt`.
- Tab đi hết luồng chính.

### Responsive
- Mobile-first; breakpoint cố định 640 / 768 / 1024 / 1280.
- Không tràn/ngắt xấu ở 320px + 200% zoom; test 390×844 / 768×1024 / 1440×900.
- Bảng rộng: scroll ngang có chỉ báo hoặc chuyển card ở mobile.

### Chuyển động
- 150–300ms, easing `cubic-bezier(0.2, 0, 0, 1)`; chỉ animate `transform`/`opacity`; tôn trọng `prefers-reduced-motion`.

### Bằng chứng trước khi xong
- Chạy `preview_page` → `check_design` → chụp ảnh thật bằng Playwright (`D:/AI/playwright.cmd screenshot ...`) và dán ảnh vào kết quả.
- Sửa UI cũ phải so `compare_design`.

### Cấm (AI slop)
- Cấm gradient tím-xanh, glow neon, 3 card icon tròn giống nhau, hero "Empower your workflow", glassmorphism tràn lan.
- Cấm bịa số liệu (10k users, 4.9★) và logo đối tác không có thật.

## Icon & favicon (2026-12-11)

**UI icon trong code**: chỉ dùng `lucide-react` (đang có). Không thêm bộ icon thứ hai (hugeicons/tabler/phosphor) vào app — trộn bộ là lệch stroke + nặng bundle. Icon trong **mockup** thì dùng `find_icons` + `use_icons` của design-studio (Tabler 870 + Phosphor 636, offline, sprite `icons.svg`).

**Quy ước icon hệ thống** (theo icon-system spec, Owl-Listener MIT):
- Grid gốc **24×24**, stroke 1.5–2, keyline tròn; mọi icon cùng viewBox `0 0 24 24`.
- Cỡ: XS 12–16 · S 20 · M 24 · L 32 · XL 48+; trong UI thường 16/20/24.
- Tên file/component: `icon-[nhóm]-[tên]-[variant]`, nhóm ∈ action, navigation, content, communication, social, status, file, device.
- Giao: SVG source + sprite/`<symbol>` + wrapper React; copy Figma nếu có.

**Checklist trước khi chốt icon/favicon** (theo App Icon Design, awesome-genmedia):
- Đọc được ở **29px** (và 16px cho favicon); **một** tiêu điểm, không chữ, không nhiều vật.
- Không trong suốt cho icon nền (iOS yêu cầu opaque); silhouette rõ khi đổi 1 màu.
- Đúng bộ size: favicon 16/32, Apple touch 180, Android 192 (+maskable 512), OG 1200×630.
- Kiểm trên nền sáng **và** tối, cạnh icon đối thủ (shelf test).

**Sinh bộ file**: dùng skill `logo-design` (`~/.agents/skills/logo-design`):
`python scripts/svg_audit.py <logo>.svg` → `python scripts/export_variants.py <logo>.svg --web-icons --out-dir public/brand`
→ ra favicon.ico + icon-192/512 + apple-touch-icon + site.webmanifest; sau đó thêm `<link>` vào `index.html`.

- Bộ icon A1 (chụp đèn sưởi + gà con) đã có sẵn: `D:\AI\out\smartpoultry-a1\` (`a1.svg` master, `a1-symbol.svg`, `a1-mono.svg`, `a1-small.svg`, `brand/` đủ favicon.ico + 192/512 + maskable + webmanifest + head-snippet). Copy `brand\*` → `public/brand/` rồi nhúng snippet; xem `README.txt` trong đó.
