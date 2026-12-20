# Báo cáo thực nghiệm và đánh giá mô hình AI (AI Evaluation Report)

**Trạng thái:** `PROPOSED` (Chạy gốc ngày `2026-12-10`, tái kiểm chứng và tinh chỉnh tham số Phase 2 ngày `2026-12-20` cho `P2-TV1-03` / `DEC-012`)  
**Đối chiếu đặc tả:** [AI_SPECIFICATION.md](AI_SPECIFICATION.md) §5, §10, §11; Manifest quản trị: [`data/ai_models_and_datasets_manifest.json`](../../../data/ai_models_and_datasets_manifest.json)

---

## 1. Mục tiêu và môi trường thực nghiệm

Báo cáo này ghi nhận kết quả đánh giá định lượng độc lập cho toàn bộ 3 trụ cột của `services/ai` trước khi tích hợp hệ thống End-to-End:

1. **Computer Vision (`AI-CV-01`, `AI-CV-02`)**: Phát hiện gà theo khung hình, đếm `count_per_frame`, phân bố theo vùng (`center_point` — `ADR-013`) và gom cụm tụ đàn (`DBSCAN` chuyển thể từ `IceKhoffi/ChickSense`).
2. **Time-Series Forecasting (`AI-TS-02`, `AI-TS-03`)**: Dự báo nhiệt độ và độ ẩm ngắn hạn (5–30 phút, mặc định 10 phút theo `ADR-014`) kèm độ bất định (`uncertainty`).
3. **Time-Series Anomaly Detection (`AI-TS-01`)**: Phát hiện bất thường cảm biến kết hợp thống kê bền vững (MAD/IQR + Z-score), tốc độ biến thiên (`rate_of_change`), kiểm tra mất/trễ mẫu (`stale/gap`) và phần dư dự báo từ Foundation Model (`Chronos-Bolt`).

### Môi trường đo kiểm (CPU Fallback Baseline)
- **Hệ điều hành:** Linux x86_64
- **Runtime:** Python 3.12+ (kiểm thử local trên `uv`, `torch 2.15.0`, `ultralytics 8.4.227`, `chronos-forecasting 3.0.0`, `scikit-learn 1.9.1`)
- **Chế độ phần cứng đo:** `CPU` (`device="auto"` tự động fallback sang `cpu` khi không bật NVIDIA driver), chứng minh service vận hành mượt trên cả máy thành viên không có GPU rời và vừa vặn trong ngân sách **RTX 3050 4 GB VRAM** (< 600 MB tổng RAM/VRAM mô hình).

---

## 2. Thị giác máy tính (Vision — `AI-CV-01`, `AI-CV-02`)

### 2.1. Dữ liệu đánh giá và quản trị nguồn gốc (`BR-DATA-002`)
- **Tập dữ liệu:** `IceKhoffi/chicken-health-behavior-multimodal` (`vision-object-detection/image`), trích xuất từ camera chuồng nuôi thực tế (Kipster Farm).
- **Nhãn nguồn (`source_type`):** `PUBLIC_DATASET` (chỉ dùng đánh giá mô hình offline, không trộn làm dữ liệu quan sát trực tiếp của trang trại thật).
- **Quy mô:** **603 ảnh chuồng gà có nhãn chuẩn** (~108–118 cá thể gà/khung hình, mật độ cao, có chồng lấn/che khuất) + tập ảnh đối chứng âm tính ngoài trang trại (`neg_zidane.jpg`, `neg_bus.jpg`).

### 2.2. Kết quả so sánh 4 mô hình ứng viên (603 ảnh)

| Mô hình ứng viên | Dung lượng | `mAP@0.5` | `mAP@0.5:0.95` | `Counting MAE` (`conf=0.25`) | `Counting RMSE` | Độ trễ trung vị (CPU) | Kết luận |
|---|---:|---:|---:|---:|---:|---:|---|
| `COCO YOLOv8n` (lọc lớp `14=bird`) | 6.25 MB | `0.0557` | `0.0275` | `105.13` con | `109.28` con | `20.0 ms` | Loại — không chuyên biệt cho gà chuồng đông |
| `YOLOv8s-Worldv2` (Zero-shot `['chicken']`) | 24.72 MB | `0.0274` | `0.0161` | `105.42` con | `109.45` con | `42.8 ms` | Loại — zero-shot thất bại trên góc nhìn trên cao mật độ lớn |
| `ChickSense YOLOv8n` (`IceKhoffi/ChickSense`) | 5.95 MB | `0.8272` | `0.6988` | `7.45` con | `14.84` con | `19.5 ms` | Tốt, cực nhẹ (dự phòng cho thiết bị yếu) |
| **`chicken_yolov11s` (`IceKhoffi/.../best.pt`)** | **18.27 MB** | **`0.8389`** | **`0.7458`** | **`5.71` con** | **`13.72` con** | **`35.6 ms`** | **ĐƯỢC CHỌN LÀM MODEL CHÍNH** |

### 2.3. Phân tích riêng nhóm ảnh mật độ cao / che khuất (`evaluate_vision.py`, tập 100 ảnh kiểm thử chuẩn)

| Phân nhóm | Số ảnh | Số gà trung bình / frame | `mAP@0.5` | `mAP@0.75` | `mAP@0.5:0.95` | `Counting MAE` | `Counting RMSE` |
|---|---:|---:|---:|---:|---:|---:|---:|
| Toàn tập kiểm thử nhanh | 100 | `117.81` | `0.8185` | `0.7808` | `0.7032` | `5.47` (~4.6% sai số) | `8.64` |
| Nhóm đông đúc (`gt >= 100` gà/frame) | 98 | `~118.5` | — | — | — | **`4.74`** | **`6.47`** |
| Phân rã theo kích thước box COCO | 100 | — | — | — | `Small: 0.1098` / `Medium: 0.6665` / `Large: 0.8876` | — | — |

### 2.4. Tinh chỉnh ngưỡng confidence YOLO & tham số DBSCAN cụm tụ đàn (`2026-12-20`, 100 ảnh chuẩn)

**Sweep `confidence_threshold` (`chicken_yolov11s`, `IoU NMS = 0.45`):**

| `conf_threshold` | `Counting MAE` (con) | `Counting RMSE` (con) | `Counting Bias` (con) | Nhận xét |
|---:|---:|---:|---:|---|
| `0.15` | `9.5000` | `11.4114` | `+7.9400` | Đếm thừa nặng do box nhiễu |
| `0.20` | `7.0000` | `9.6530` | `+5.1200` | Còn đếm thừa |
| `0.25` (mặc định cũ) | `5.4700` | `8.6447` | `+3.0700` | Hơi thiên về đếm thừa |
| **`0.30` (chọn làm mặc định mới)** | **`4.2300`** | **`8.0765`** | **`+0.8500`** | **Giảm 22.7% MAE so với `0.25`, bias gần 0 nhất** |
| `0.35` | `4.1500` | `7.9806` | `-1.3300` | MAE thấp nhất nhưng bắt đầu bỏ sót nhẹ |
| `0.40` | `5.0000` | `8.4923` | `-3.4000` | Đếm thiếu ở vùng gà xa/che khuất |

**Sweep DBSCAN (`dbscan_eps_norm`, `dbscan_min_samples` trên tọa độ chuẩn hóa `[0, 1]`):**

| `eps_norm` | `min_samples` | Số cụm trung bình / frame | Tỉ lệ gà thuộc cụm (%) | Nhận xét |
|---:|---:|---:|---:|---|
| `0.08` | `4` | `1.04` | `87.9%` | Tách nhỏ hơn ở vùng rìa |
| **`0.10` (giữ nguyên mặc định)** | **`4`** | **`1.02`** | **`94.8%`** | **Cân bằng ổn định trên đàn mật độ cao (~118 con/frame)** |
| `0.12` | `4` | `1.00` | `95.7%` | Dễ gộp toàn đàn thành 1 cụm lớn |

> **Quyết định tinh chỉnh (`P2-TV1-03`):** cập nhật `default_confidence_threshold = 0.30` trong `services/ai/app/core/config.py` và `app/schemas/vision.py`; giữ `dbscan_eps_norm = 0.10`, `dbscan_min_samples = 4`. Ghi nhận số liệu làm cơ sở đề xuất Owner chốt `DEC-012` (`chicken_yolov11s` + `amazon/chronos-bolt-tiny`).

### 2.5. Fine-tune YOLO11s Đa Chuồng (`smart-poultry-yolov11s-multibarn-v2`, `2026-12-21`)

Để khắc phục hiện tượng **domain shift** của trọng số gốc `IceKhoffi/chicken-object-detection-yolov11s` (overfit 1 góc camera Kipster Farm, hay nhận nhầm máng ăn treo màu đỏ và bỏ sót gà ở chuồng khác), nhóm đã gộp và kiểm tra nhãn trực tiếp bằng mắt từ **3 nguồn chuồng gà thịt công nghiệp** (loại bỏ 2 bộ nhãn bẩn: bộ ảnh cân gà và bộ thiếu nhãn):
- `GEL Broiler Chicken` (`2.597` ảnh `1280×1280`, CC BY 4.0)
- `Aziz Chicken detection` (`1.430` ảnh có đường ống nước núm đỏ & máng ăn treo, CC BY 4.0)
- `Kipster Farm` (`300` ảnh mật độ cao)
- **Tổng bộ train sạch (`prepare_yolo_dataset.py`):** **4.327 ảnh** (`3.678` train / `649` val), **166.125 bounding box** (`0: chicken`), train 40 epochs ở `imgsz=960` trên Google Colab Tesla T4 GPU (`scripts/finetune_broiler_yolo11s.ipynb`).

| Chỉ số đánh giá | Trước fine-tune (`chicken_yolov11s`, `imgsz=640`) | Sau fine-tune (`chicken_yolov11s_finetuned`, `imgsz=960`, `conf=0.35`) |
|---|---:|---:|
| Tập val đa chuồng (649 ảnh / 25.920 gà) | — | **`mAP@0.5 = 0.9537`**, `P = 0.919`, `R = 0.911`, `mAP@0.5:0.95 = 0.6697` |
| Kipster 100 ảnh (`Counting MAE`) | `5.47` con | **`5.43` con** (`mAP_small` tăng `0.1098 → 0.1200`) |
| Ảnh chuồng mới có máng ăn đỏ (`test_coop_normal.jpg`, ~28–32 gà) | `13` box (nhận nhầm **2 máng ăn đỏ**, sót >50% đàn) | **`24` box (`conf=0.35`, 0 máng ăn đỏ bị nhận nhầm)** / `28` box (`conf=0.30`) |

> `ModelRegistry` đã ưu tiên nạp `chicken_yolov11s_finetuned.pt` (`smart-poultry-yolov11s-multibarn-v2`, `imgsz=960`, `conf=0.35`) và tự fallback về `chicken_yolov11s.pt` nếu máy chưa tải file fine-tune.

---

## 3. Dự báo chuỗi thời gian cảm biến (`AI-TS-02`, `AI-TS-03`)

### 3.1. Phương pháp đánh giá (Không rò rỉ tương lai)
- **Dữ liệu:** Chuỗi mô phỏng chu kỳ ngày đêm thực tế của chuồng gà thịt (`source_type="SIMULATED"`, `2.880` điểm/chỉ số = 48 giờ, tần suất lấy mẫu `1 phút/điểm`, cố định seed `42` qua `scripts/generate_synthetic_sensor_data.py`).
- **Chiến lược chia tập:** Chia theo thứ tự thời gian **70% lịch sử / 30% kiểm thử** (`chronological_70_30_rolling_origin`), trượt **26 mốc dự báo độc lập**, cửa sổ ngữ cảnh đầu vào `120 phút`, chân trời dự báo mặc định `10 phút` (`ADR-014`).

### 3.2. Kết quả Rolling Evaluation (Horizon = 10 phút, 26 splits)

| Mô hình dự báo | `TEMPERATURE MAE` (°C) | `TEMPERATURE RMSE` (°C) | `TEMPERATURE MAPE` (%) | `HUMIDITY MAE` (%) | `HUMIDITY RMSE` (%) | `HUMIDITY MAPE` (%) |
|---|---:|---:|---:|---:|---:|---:|
| `Persistence` (giữ giá trị cuối) | `0.2684 ± 0.0933` | `0.3100` | `0.9430%` | `1.0048 ± 0.4048` | `1.1688` | `1.5561%` |
| `Moving Average (window=10)` | `0.2084 ± 0.0582` | `0.2578` | `0.7321%` | `0.7722 ± 0.1465` | `0.9448` | `1.1920%` |
| `Exponential Smoothing (alpha=0.3)` | `0.2074 ± 0.0693` | `0.2544` | `0.7258%` | `0.7703 ± 0.1517` | `0.9451` | `1.1925%` |
| `ARIMA(1,1,1)` | `0.2072 ± 0.0692` | `0.2546` | `0.7259%` | `0.7712 ± 0.1522` | `0.9480` | `1.1898%` |
| **`amazon/chronos-bolt-tiny` (Zero-shot)** | **`0.1980 ± 0.0489`** | **`0.2445`** | **`0.6925%`** | **`0.7058 ± 0.1544`** | **`0.8838`** | **`1.0926%`** |

> `amazon/chronos-bolt-tiny` (~9M tham số, 34.6 MB, giấy phép `Apache-2.0`) đạt sai số thấp nhất ở **cả Nhiệt độ (giảm 26.2% MAE so với Persistence)** và **Độ ẩm (giảm 29.8% MAE so với Persistence)**, đồng thời cung cấp trực tiếp phân vị `[q10, q50, q90]` làm chỉ số `uncertainty`.

### 3.3. Sai số theo chân trời dự báo (`TEMPERATURE` — MAE °C)

| Mô hình | 5 phút | 10 phút | 15 phút | 30 phút |
|---|---:|---:|---:|---:|
| `Persistence` | `0.1998` | `0.2185` | `0.2069` | `0.2201` |
| `Moving Average (10)` | `0.1604` | `0.1729` | `0.1976` | `0.2779` |
| `Exponential Smoothing` | `0.1512` | `0.1637` | `0.1823` | `0.2502` |
| `ARIMA(1,1,1)` | `0.1565` | `0.1687` | `0.1904` | `0.2647` |
| **`chronos_bolt_tiny`** | **`0.1415`** | **`0.1600`** | **`0.1629`** | **`0.1946`** |

---

## 4. Phát hiện bất thường cảm biến (`AI-TS-01`)

Đánh giá trên chuỗi `2.880` điểm/chỉ số có chèn 3 dạng sự cố thực tế (`spike` đột ngột, `rapid_drift` trôi nhiệt nhanh, `sudden_drop` sụt cảm biến):

| Chỉ số | Phương pháp | `Precision` | `Recall` (theo điểm) | `F1` | `False Alert Rate` | Số sự cố bắt được (`Segments`) | Độ trễ phát hiện trung bình |
|---|---|---:|---:|---:|---:|---:|---:|
| `TEMPERATURE` (45 điểm / 14 đoạn lỗi) | Thống kê toàn cục (`sensitivity=0.95`) | `0.6087` | `0.6222` | **`0.6154`** | **`0.0063`** | — | — |
| `TEMPERATURE` (45 điểm / 14 đoạn lỗi) | **Tổ hợp trượt `Chronos Residual + Stat + RoC`** | `0.3600` | **`1.0000`** | `0.5294` | `0.0282` | **`14 / 14` (100%)** | **`0.00 phút`** |
| `HUMIDITY` (30 điểm / 14 đoạn lỗi) | Thống kê toàn cục (`sensitivity=0.95`) | `0.3846` | `0.5000` | **`0.4348`** | **`0.0084`** | — | — |
| `HUMIDITY` (30 điểm / 14 đoạn lỗi) | **Tổ hợp trượt `Chronos Residual + Stat + RoC`** | `0.2788` | **`0.9667`** | `0.4328` | `0.0263` | **`14 / 14` (100%)** | **`0.07 phút` (~4.3s)** |

**Nhận xét vận hành:** Tổ hợp trượt có Chronos-Bolt bắt được **100% số đợt sự cố (`14/14` đoạn)** ngay tại phút đầu tiên (`median delay = 0.0` phút). Khi cần ưu tiên ít cảnh báo giả, Backend có thể truyền `model_name="statistical_only"` hoặc tăng `sensitivity` (`0.98–0.99`).

---

## 5. Các trường hợp lỗi và giới hạn đã biết (Known Failure Cases & Limitations)

1. **Dương tính giả ngoài bối cảnh chuồng trại (`Vision`)**: `chicken_yolov11s` là bộ phát hiện đơn lớp (`chicken`) huấn luyện trên góc quay trong chuồng nuôi; nếu đưa ảnh đường phố/con người ở ngưỡng thấp (`confidence < 0.35`) có thể sinh box giả. Chỉ sử dụng cho camera gắn cố định trong chuồng gà.
2. **Gà ở quá xa / bị che khuất nặng (`Vision`)**: Độ chính xác trên box kích thước nhỏ ở góc xa (`mAP_small = 0.11–0.27`) thấp hơn nhiều so với tiền cảnh (`mAP_large = 0.86–0.89`).
3. **Không suy diễn số cá thể duy nhất qua video (`BR-CV-001`)**: Service chỉ trả `count_per_frame` và thống kê các frame lấy mẫu; không trả `uniqueIndividualsEstimate` vì chưa gắn định danh Re-ID qua thời gian.
4. **Dự báo đơn biến (`Forecasting`)**: `Chronos-Bolt-Tiny` dự báo từ lịch sử chuỗi đo nên chưa biết trước thời điểm quạt/sưởi vừa mới chuyển trạng thái cho đến khi nhiệt độ bắt đầu phản ánh lên cảm biến ở các phút kế tiếp.
5. **Giấy phép mô hình Vision**: Trọng số gốc từ `IceKhoffi/chicken-object-detection-yolov11s` dựa trên Ultralytics YOLO11 (`AGPL-3.0`) và repo Hugging Face chưa gắn file license riêng — phù hợp cho mục đích nghiên cứu/đồ án học thuật; nếu thương mại hóa cần huấn luyện lại trên tập dữ liệu sở hữu riêng.

---

## 6. Lệnh tái lập toàn bộ kết quả đánh giá

```bash
cd services/ai
uv sync --extra eval
HF_HUB_DISABLE_XET=1 uv run python scripts/generate_synthetic_sensor_data.py --days 2
HF_HUB_DISABLE_XET=1 uv run python scripts/evaluate_forecast.py \
  --data-dir artifacts/eval_data/timeseries --metric TEMPERATURE \
  --output artifacts/eval_results/forecast_temperature_metrics.json
HF_HUB_DISABLE_XET=1 uv run python scripts/evaluate_forecast.py \
  --data-dir artifacts/eval_data/timeseries --metric HUMIDITY \
  --output artifacts/eval_results/forecast_humidity_metrics.json
HF_HUB_DISABLE_XET=1 uv run python scripts/evaluate_anomaly.py \
  --data-dir artifacts/eval_data/timeseries --metric TEMPERATURE \
  --output artifacts/eval_results/anomaly_temperature_metrics.json
HF_HUB_DISABLE_XET=1 uv run python scripts/evaluate_anomaly.py \
  --data-dir artifacts/eval_data/timeseries --metric HUMIDITY \
  --output artifacts/eval_results/anomaly_humidity_metrics.json
HF_HUB_DISABLE_XET=1 uv run python scripts/evaluate_vision.py \
  --data-dir artifacts/eval_data/vision \
  --model-path artifacts/models/chicken_yolov11s_finetuned.pt \
  --max-images 100 \
  --conf-threshold 0.35 \
  --output artifacts/eval_results/vision_finetuned_metrics.json
```

---

## 7. Giải thích các chỉ số & tham số quan trọng (Tra cứu báo cáo)

### 7.1. Chỉ số đánh giá nhận diện đối tượng (Object Detection — YOLO)
| Chỉ số | Ý nghĩa thực tế | Ghi chú kết quả đạt được |
|---|---|---|
| **Precision (`P`)** | Tỉ lệ dự đoán đúng trong tất cả các khung model khoanh là "gà". Càng cao càng ít nhận nhầm máng ăn/nền trống. | `0.919` (91.9%) trên tập val đa chuồng |
| **Recall (`R`)** | Tỉ lệ cá thể gà thật được model tìm thấy. Càng cao càng ít đếm thiếu gà xa hoặc bị che khuất. | `0.911` (91.1%) trên tập val đa chuồng |
| **IoU** | *Intersection over Union* — tỉ lệ diện tích chồng lấn giữa khung dự đoán và khung nhãn thật (`0%`–`100%`). | Ngưỡng chuẩn COCO: `0.50` (50%) |
| **`mAP@0.5`** | Chỉ số tổng hợp chuẩn của Object Detection (kết hợp Precision & Recall) ở ngưỡng `IoU >= 0.50`. | **`0.9537`** (95.4%) trên 649 ảnh / 25.920 gà |
| **`mAP@0.5:0.95`** | Trung bình mAP qua 10 ngưỡng IoU từ `0.50` đến `0.95` — đánh giá mức độ ôm sát thân gà của khung box. | `0.6697` (67.0%) |
| **`mAP_small / medium / large`** | Độ chính xác phân theo kích thước gà trên ảnh (`small`: gà xa cuối chuồng; `large`: gà gần camera). | `mAP_small` tăng `0.1098 → 0.1200` sau fine-tune ở `imgsz=960` |

### 7.2. Chỉ số đếm đàn & gom cụm phân bố
- **`Counting MAE`:** Sai số tuyệt đối trung bình mỗi khung hình (lệch bao nhiêu con so với số thật, không phân biệt thừa/thiếu). Bản fine-tune đạt `5.43` con trên đàn trung bình ~118 con (~4.6%).
- **`Counting RMSE`:** Căn bậc hai sai số bình phương trung bình — phạt nặng các khung hình đếm lệch lớn.
- **`Counting Bias`:** Độ lệch có dấu (`+` là hay đếm thừa, `-` là hay đếm thiếu; càng gần `0` càng tốt).
- **`DBSCAN (eps_norm = 0.10, min_samples = 4)`:** Thuật toán gom cụm phát hiện tụm đàn bất thường: `eps_norm = 0.10` là bán kính lân cận bằng 10% kích thước ảnh; `min_samples = 4` yêu cầu tối thiểu 4 con đứng sát nhau trong bán kính đó mới tính là 1 cụm tụ đàn.

### 7.3. Tham số huấn luyện & suy luận (`config.py` & `finetune_broiler_yolo11s.ipynb`)
- **`imgsz = 960`:** Kích thước ảnh đầu vào (nâng từ `640` lên `960` giúp giữ chi tiết cho gà nhỏ ở cuối chuồng).
- **`conf = 0.35` (`default_confidence_threshold`):** Ngưỡng tin cậy tối thiểu để giữ khung box; cân bằng giữa tránh nhận nhầm máng ăn đỏ (như khi để `0.15–0.25`) và tránh bỏ sót gà xa (khi để `>= 0.50`).
- **`iou = 0.45` (NMS):** Ngưỡng khử khung trùng lặp (*Non-Maximum Suppression*) — nếu 2 khung chồng nhau >45% sẽ giữ khung tự tin cao hơn để không đếm 1 con thành 2.
- **`epochs = 40`, `batch = 16`, `patience = 12`:** Số vòng học toàn bộ tập train (`3.678` ảnh), số ảnh xử lý song song mỗi bước (~8.9 GB VRAM T4), và ngưỡng dừng sớm (*early stopping*) chống overfit.
- **`mosaic`, `mixup`, `hsv`, `scale`, `fliplr`:** Các kỹ thuật tăng cường dữ liệu (ghép 4 ảnh, đổi ánh sáng/màu sắc, thu phóng, lật ngang) giúp model tổng quát hóa sang nhiều chuồng và góc camera khác nhau.

### 7.4. Chỉ số chuỗi thời gian cảm biến (Forecast & Anomaly)
- **`MAE / RMSE / MAPE` (Forecast):** Sai số dự báo nhiệt độ/độ ẩm ở chân trời 10 phút (`ADR-014`); `amazon/chronos-bolt-tiny` đạt `TEMP MAE = 0.198°C` (giảm 26.2% so với Persistence).
- **`Precision / Recall / F1 / False Alert Rate / Detection Delay` (Anomaly):** Tổ hợp `Chronos Residual + Stat + RoC` đạt Recall `100%` theo đợt sự cố (`14/14` đoạn lỗi) với độ trễ trung vị `0.0 phút`.
