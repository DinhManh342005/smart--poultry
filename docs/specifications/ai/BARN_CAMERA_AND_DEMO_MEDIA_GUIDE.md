# Sơ đồ Chuồng trại, Góc đặt Camera & Hướng dẫn Tạo Media Demo chuẩn cho AI Vision

Tài liệu này mô tả cấu trúc bên trong chuồng mẫu, vị trí cảm biến/thiết bị chấp hành, góc đặt camera tối ưu và quy chuẩn tạo ảnh/video demo (bằng AI hoặc quay thực tế) sao cho khớp tốt nhất với pipeline **AI Vision hiện tại** (`services/ai/app/core/config.py`: `YOLO11s` fine-tune đa chuồng `imgsz=960`, `conf=0.35`, `iou=0.45`, chia 3 vùng Trái/Giữa/Phải, `DBSCAN eps_norm=0.10`, `min_samples=4`, `max_image_size=1280`).

> **Lưu ý trung thực dữ liệu (`BR-DATA-002`):** Mọi ảnh/video được sinh bằng AI để mô phỏng kịch bản demo phải được gắn nhãn nguồn `USER_UPLOAD` hoặc `SIMULATED` khi upload/báo cáo, không trình bày như dữ liệu quay từ trang trại công nghiệp thật.

---

## 1. Ảnh sơ đồ kiến trúc chuồng & góc đặt Camera tối ưu

![Sơ đồ chuồng trại và góc đặt Camera tối ưu cho YOLO11s](assets/barn_camera_layout_blueprint.jpg)

---

## 2. Sơ đồ dạng Text (Mặt bằng & Mặt cắt)

### 2.1. Mặt bằng chuồng mẫu (`10m × 6m` — nhìn từ trên xuống)

```text
                        [ CAM-01: CCTV CỐ ĐỊNH TRÊN TRẦN ]
                          (Cao 2.8m · Nghiêng 50° xuống)
                                      │
  ┌───────────────────┬───────────────┼───────────────┬───────────────────┐
  │    AI ZONE TRÁI   │         AI ZONE GIỮA          │   AI ZONE PHẢI    │
  │     (0% - 33%)    │          (33% - 66%)          │   (66% - 100%)    │
  │                   │                               │                   │
  │ [QUẠT GPIO26]     │        (ĐÈN SƯỞI/ÚM           │                   │
  │  >>> gió thổi >>> │         GPIO27 treo)          │                   │
  │                   │                               │                   │
  │  ═══ Máng ăn 1 ═══════════════════════════════════════════════════    │
  │    ●   ●    ●     │    ●   ●   ●   ●   ●   ●      │    ●   ●   ●      │
  │  [DHT22+MQ2 A]    │                               │  [DHT22+MQ2 B]    │
  │  (ZONE_A · 0.5m)  │  ─── Dây núm uống nước ───    │  (ZONE_B · 0.5m)  │
  │    ●    ●   ●     │    ●   ●   ●   ●   ●          │    ●   ●   ●      │
  │  ═══ Máng ăn 2 ═══════════════════════════════════════════════════    │
  │                   │                               │                   │
  └───────────────────┴───────────────────────────────┴───────────────────┘
  |<──────── IoT ZONE_A (0–5m) ──────>|<──────── IoT ZONE_B (5–10m) ─────>|
```

### 2.2. Mặt cắt góc nghiêng Camera tối ưu cho `YOLO11s`

```text
  Trần chuồng (3.2m) ─────────────────────────[Đèn LED trắng đều]──────────
  [CAM-01] (Cao 2.6m - 3.0m)
     \  Góc chúi xuống 45° - 60° (KHÔNG quay ngang tầm mắt, KHÔNG góc 90° thẳng đứng)
      \
       \   Vùng quét tối ưu (FOV 80° - 90°, không méo fisheye)
        \
         \              🐔   🐔   🐔   🐔   🐔   🐔
  Sàn trấu (0m) ═══════════════════════════════════════════════════════════
                [Cảm biến DHT22+MQ2 cao 0.4–0.6m ngang tầm gà]
```

---

## 3. Thông số kỹ thuật tối ưu ("Sweet Spot") cho AI hiện tại

| Hạng mục | Thông số khuyến nghị | Lý do khớp với pipeline `services/ai/` |
|---|---|---|
| **Độ phân giải ảnh/video** | **`1280 × 720` (16:9 HD)** | `frame_sampler.py` tự resize cạnh lớn nhất về `max_image_size = 1280`, YOLO suy luận ở `imgsz = 960`. |
| **Góc đặt camera** | **Góc cao CCTV chúi xuống `45° – 60°`**, cao `2.6 – 3.0m`, cố định 100% | Khớp phân bố tập huấn luyện 3 chuồng (GEL + Aziz + Kipster). Góc ngang (`< 20°`) dễ bị che khuất (`iou=0.45` gộp box); góc `90°` thẳng đứng dễ nhầm vật tròn. |
| **Ống kính / FOV** | **Tiêu cự thường (`80° – 90°`), KHÔNG dùng fisheye** | Giữ tỷ lệ tọa độ chuẩn hóa `[0, 1]` không bị méo cho `DBSCAN (eps_norm = 0.10)`. |
| **Kích thước mỗi con gà** | **`40 – 120 px`** (~3%–10% chiều rộng khung hình) | Ở `imgsz=960`, gà `< 20px` ở xa dễ bị sót; gà quá sát ống kính làm sai khoảng cách cụm. |
| **Mật độ đàn khi demo** | **`20 – 45 con`** (gà thịt trắng Ross 308 / Cobb 500, 2–4 tuần tuổi) | Đủ đông để thấy rõ chia 3 vùng & kích hoạt `DBSCAN (min_samples = 4)`, vẫn tách bạch để đối chiếu trực quan bằng mắt thường. |
| **Ánh sáng & Nền chuồng** | **Ánh sáng trắng/trung tính đều, nền trấu nâu sáng** | Tạo tương phản rõ với gà lông trắng; tránh ánh đèn sưởi đỏ gắt phủ kín khung hoặc bóng tối sâu. |
| **Video demo** | **MP4 (H.264), 720p, `15 – 24 FPS`, dài `5 – 8 giây` (~3–8 MB)** | `frame_sampler.py` lấy tối đa `max_frames_per_video = 50`; video ngắn giúp xử lý nhanh khi demo trực tiếp. |

---

## 4. Các trường hợp nên tránh khi tạo ảnh/video demo

- Camera di chuyển (pan, tilt, zoom, cầm tay rung) — luôn khóa **static fixed ceiling CCTV**.
- Gà chồng đè thành khối trắng đặc 150–300 con không còn kẽ hở.
- Khung hình tối mù, hồng ngoại đen trắng (IR night vision), hoặc nhòe chuyển động (`motion blur`).
- Góc máy sát sàn nhìn ngang (`eye-level`) khiến hàng gà phía trước che khuất hàng gà phía sau.

---

## 5. Bộ Prompt mẫu đồng nhất 1 góc camera (4 kịch bản kiểm thử)

> **Quy trình khuyến nghị:** Tạo **1 ảnh gốc chuẩn** (`normal_spread`) trước, sau đó dùng chức năng **Image-to-Image Edit** trên chính ảnh gốc đó cho 3 kịch bản còn lại để giữ nguyên 100% chuồng, máng ăn, ánh sáng và góc máy như 1 camera CCTV cố định thật.

### Kịch bản 1 — Phân bố bình thường (`normal_spread`)
```text
Photorealistic fixed ceiling CCTV surveillance photo inside a clean modern commercial broiler chicken barn, 16:9 1280x720, camera mounted at 2.8m height angled 50 degrees downward, natural standard lens (no fisheye), bright even white LED lighting, light brown wood-shaving litter floor, two hanging red/yellow pan feeder lines and nipple drinker line running lengthwise, 30 white Ross 308 broiler chickens (3 weeks old) evenly and naturally spaced across the entire floor with clear separation between birds, sharp focus, realistic documentary farm footage, no text or watermark.
```

### Kịch bản 2 — Tụ đàn do lạnh (`huddling_cold` — kích hoạt DBSCAN)
```text
Keep the exact same barn interior, floor, feeders, lighting, and fixed camera angle. Reposition the 30 white broiler chickens so that ~24 chickens huddle tightly together in 2 dense clusters in the center zone under a brooder lamp, leaving the left and right edges mostly empty.
```

### Kịch bản 3 — Tránh nóng / dạt tường (`heat_stress`)
```text
Keep the exact same barn interior, floor, feeders, lighting, and fixed camera angle. Reposition the 30 white broiler chickens so they spread out along the far left and right side walls near the ventilation area, leaving the center zone sparse.
```

### Kịch bản 4 — Chuồng trống / Hard Negative (`empty_hard_negative` — kiểm chứng chống nhận nhầm máng ăn)
```text
Keep the exact same barn interior, wood-shaving litter floor, hanging red/yellow pan feeders, nipple drinker line, lighting, and fixed camera angle, but remove all chickens (or leave only 3 chickens far apart) to verify zero false positives on feeders and equipment.
```

### Chuyển ảnh sang Video ngắn (Image-to-Video, `5–6 giây`, `720p`)
```text
Static fixed ceiling CCTV camera, absolutely zero camera movement, no pan, no zoom. Subtle realistic broiler chicken behavior: gently walking, pecking wood shavings and eating from hanging feeders, natural lighting, crisp 720p.
```
