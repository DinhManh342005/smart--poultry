# 📋 DOC-01 — Software Requirements Specification (SRS)

**Trạng thái:** Draft kỹ thuật dựa trên [Project Baseline](01_PROJECT_BASELINE.md)  
**Đối tượng:** BA, Backend, AI, IoT, Frontend, Tester, Reviewer

---

## 🎯 1. Mục đích và phạm vi

Hệ thống hỗ trợ quản lý và giám sát chăn nuôi gà thịt theo lứa, theo dõi môi trường chuồng, phân tích ảnh/video, phát hiện bất thường, dự báo môi trường, cảnh báo và điều khiển thiết bị mô phỏng.

### ❌ Không nằm trong phạm vi:

- Chẩn đoán bệnh hoặc thay thế bác sĩ thú y.
- Tự kê đơn, tự quyết định thuốc/vaccine/liều lượng.
- Cam kết đếm chính xác toàn bộ đàn từ một ảnh/video nếu chưa có phương pháp tracking/định danh phù hợp.
- Khẳng định dữ liệu mô phỏng là dữ liệu trang trại thật.
- Điều khiển phần cứng thật trong MVP.

---

## 👥 2. Actor và quyền

| Actor | Mô tả | Quyền chính |
|-------|-------|-------------|
| 👑 ADMIN | Quản trị hệ thống | Tài khoản, vai trò, cấu hình hệ thống, audit |
| 👨‍💼 FARM_MANAGER | Quản lý trang trại | Farm/house/flock, ngưỡng, theo dõi, cảnh báo, điều khiển |
| 👨‍🌾 STAFF | Nhân viên | Xem khu vực được phân công, ghi nhận chăm sóc, tiếp nhận/xử lý công việc được cấp quyền |

> 💡 **PROPOSED:** phân quyền theo role kết hợp phạm vi dữ liệu (farm/house assignment). Không chỉ kiểm tra role ở mức endpoint; phải kiểm tra quyền truy cập tài nguyên cụ thể.

---

## ⚙️ 3. Yêu cầu chức năng

### 🔐 3.1 AUTH — Authentication & Authorization

- **REQ-AUTH-001:** Người dùng đăng nhập bằng thông tin xác thực hợp lệ.
- **REQ-AUTH-002:** Người dùng đăng xuất; phiên/token theo thiết kế bảo mật được vô hiệu hóa phù hợp.
- **REQ-AUTH-003:** Backend xác thực request được bảo vệ.
- **REQ-AUTH-004:** Backend kiểm tra role và quyền trên tài nguyên.
- **REQ-AUTH-005:** ADMIN tạo, cập nhật, khóa và mở khóa tài khoản.
- **REQ-AUTH-006:** Người dùng xem/cập nhật thông tin cá nhân trong phạm vi cho phép.
- **REQ-AUTH-007:** Ghi audit cho hành động quản trị và hành động nhạy cảm.

---

### 🏠 3.2 FARM / HOUSE

- **REQ-FARM-001:** FARM_MANAGER tạo và cập nhật thông tin trang trại.
- **REQ-HOUSE-001:** Quản lý tạo/cập nhật/ngừng sử dụng house.
- **REQ-HOUSE-002:** House có mã định danh, tên, sức chứa và trạng thái.
- **REQ-HOUSE-003:** Gán thiết bị/cảm biến/camera vào house.
- **REQ-HOUSE-004:** Cấu hình ngưỡng môi trường theo house và/hoặc giai đoạn đàn.
- **REQ-HOUSE-005:** Xem trạng thái hoạt động và dữ liệu hiện tại của house.

---

### 🐔 3.3 FLOCK

- **REQ-FLOCK-001:** Tạo lứa nuôi với mã, loại/giống, ngày bắt đầu, số lượng ban đầu, house.
- **REQ-FLOCK-002:** Hệ thống tính tuổi đàn từ ngày bắt đầu và ngày mô phỏng/ngày hiện tại.
- **REQ-FLOCK-003:** Theo dõi số lượng đàn và sự kiện chết/loại thải nếu có ghi nhận.
- **REQ-FLOCK-004:** Theo dõi giai đoạn phát triển.
- **REQ-FLOCK-005:** Lưu bản ghi hằng ngày và lịch sử tăng trưởng.
- **REQ-FLOCK-006:** Kết thúc và lưu trữ lứa nuôi.
- **REQ-FLOCK-007:** Không cho phép hai lứa active chiếm cùng house nếu quy tắc sức chứa/hoạt động không cho phép.

---

### 🌾 3.4 FEED / WATER / CARE

- **REQ-FEED-001:** Quản lý loại thức ăn và ghi nhận lượng dùng theo ngày.
- **REQ-WATER-001:** Ghi nhận lượng nước theo ngày.
- **REQ-CARE-001:** Tạo lịch chăm sóc và ghi nhận công việc đã thực hiện.
- **REQ-CARE-002:** Quản lý lịch vệ sinh, tiêm phòng và ghi nhận sử dụng sản phẩm thú y.
- **REQ-CARE-003:** Nội dung hướng dẫn phải có nguồn và ngày cập nhật.
- **REQ-CARE-004:** Không tự sinh đơn thuốc hoặc liều dùng từ AI.

---

### 📡 3.5 IOT

- **REQ-IOT-001:** Nhận telemetry có định danh thiết bị/house và timestamp.
- **REQ-IOT-002:** Kiểm tra dữ liệu hợp lệ trước khi sử dụng.
- **REQ-IOT-003:** Lưu lịch sử cảm biến.
- **REQ-IOT-004:** Hiển thị giá trị mới nhất, biểu đồ và trạng thái kết nối.
- **REQ-IOT-005:** Phát hiện dữ liệu thiếu, stale, ngoài miền hợp lệ hoặc mất kết nối.
- **REQ-IOT-006:** Hỗ trợ nhiều thiết bị/cảm biến và kịch bản mô phỏng.

---

### 📷 3.6 CAM / AI Vision

- **REQ-CAM-001:** Tải và quản lý ảnh/video mẫu.
- **REQ-CAM-002:** Tạo job phân tích bất đồng bộ.
- **REQ-AI-CV-001:** Phát hiện gà trên ảnh/khung hình.
- **REQ-AI-CV-002:** Trả về bounding boxes, confidence, class và kích thước ảnh/khung hình.
- **REQ-AI-CV-003:** Thống kê detection theo vùng được cấu hình.
- **REQ-AI-CV-004:** Lưu model/version, nguồn dữ liệu, thời gian và trạng thái job.
- **REQ-AI-CV-005:** Không cộng detection qua các frame để tuyên bố số cá thể duy nhất nếu không có tracking/identity logic được đánh giá.

---

### 🧠 3.7 AI dữ liệu và khuyến nghị

- **REQ-AI-DATA-001:** Phát hiện bất thường trên telemetry.
- **REQ-AI-DATA-002:** Dự báo ngắn hạn nhiệt độ và độ ẩm.
- **REQ-AI-DATA-003:** So sánh dự báo với baseline đơn giản.
- **REQ-AI-DATA-004:** Tổng hợp tín hiệu thành mức rủi ro có bằng chứng.
- **REQ-AI-DATA-005:** Giải thích kết quả dựa trên dữ liệu/quy tắc có thể truy vết.
- **REQ-AI-DATA-006:** Đề xuất hành động; không tự khẳng định nguyên nhân khi thiếu bằng chứng.
- **REQ-AI-DATA-007:** Gắn model/version và thời điểm tạo vào mọi prediction.

---

### 🚨 3.8 ALERT

- **REQ-ALERT-001:** Tạo cảnh báo từ ngưỡng hoặc bất thường.
- **REQ-ALERT-002:** Cảnh báo chứa house, thời điểm, severity, evidence và nguồn phát hiện.
- **REQ-ALERT-003:** Người dùng tiếp nhận và cập nhật trạng thái xử lý.
- **REQ-ALERT-004:** Lưu lịch sử thay đổi và người thao tác.
- **REQ-ALERT-005:** Hạn chế tạo cảnh báo trùng lặp bằng deduplication/cooldown có cấu hình.

---

### 🎮 3.9 CTRL

- **REQ-CTRL-001:** Manual mode cho phép người có quyền điều khiển thiết bị.
- **REQ-CTRL-002:** AI-assisted mode hiển thị đề xuất và yêu cầu người dùng chấp nhận.
- **REQ-CTRL-003:** Automatic mode tự quyết định theo policy đã cấu hình mà không cần xác nhận từng lệnh.
- **REQ-CTRL-004:** Lệnh điều khiển phải qua Control Service/Rule Engine, không nhận lệnh trực tiếp từ AI Service.
- **REQ-CTRL-005:** Kiểm tra sensor freshness, validity, safety bounds, device availability trước khi thực thi.
- **REQ-CTRL-006:** Người có quyền có thể override chế độ tự động; hành động được audit.
- **REQ-CTRL-007:** Lưu command, decision, result và trạng thái thiết bị.
- **REQ-CTRL-008:** Xác minh trạng thái sau khi gửi lệnh; timeout/failure tạo sự kiện/cảnh báo.

---

### 📊 3.10 REPORT / KNOWLEDGE

- **REQ-REPORT-001:** Dashboard tổng hợp farm/house/flock, môi trường, cảnh báo, thiết bị.
- **REQ-REPORT-002:** Tra cứu lịch sử theo thời gian và lứa nuôi.
- **REQ-KNOW-001:** Hiển thị thông tin chăm sóc/phòng bệnh có nguồn.
- **REQ-KNOW-002:** Phân biệt thông tin tham khảo với dữ liệu và kết luận của hệ thống.

---

## 📐 4. Yêu cầu phi chức năng

| Mã | Yêu cầu | Nội dung |
|----|---------|----------|
| NFR-001 | 🔒 Security | endpoint được bảo vệ phải xác thực và kiểm tra quyền. |
| NFR-002 | 🛡️ Data integrity | dữ liệu nghiệp vụ có ràng buộc, timestamp và nguồn. |
| NFR-003 | 🔍 Traceability | thao tác nhạy cảm, lệnh điều khiển và kết quả AI có thể truy vết. |
| NFR-004 | 🛡️ Reliability | lỗi AI không làm dừng chức năng quản lý cơ bản. |
| NFR-005 | ⚠️ Safety | lỗi sensor/AI/network không được dẫn đến điều khiển không kiểm soát. |
| NFR-006 | ⚡ Performance | xử lý video bất đồng bộ; API quản lý không bị giữ mở trong suốt thời gian inference. |
| NFR-007 | 🛠️ Maintainability | module có ranh giới rõ, test được độc lập. |
| NFR-008 | 🚀 Portability | có hướng dẫn chạy local và dữ liệu demo tái lập được. |
| NFR-009 | 📊 Observability | log có correlation/request/job ID; không log secret. |
| NFR-010 | 🏷️ Data provenance | mọi dữ liệu mô phỏng/công khai/suy luận được phân biệt. |

> 💡 Các mục tiêu số về latency, throughput, uptime và dung lượng là `TBD` cho đến khi có môi trường chạy và kịch bản benchmark.

---

## 📜 5. Business rules

| Mã | Nội dung |
|----|----------|
| BR-DATA-001 | mọi record dữ liệu phải có nguồn hoặc loại dữ liệu. |
| BR-DATA-002 | `SIMULATED`, `REAL_OBSERVATION`, `AI_INFERENCE`, `PUBLIC_DATASET` không được trộn lẫn về ngữ nghĩa. |
| BR-FLOCK-001 | tuổi đàn được tính từ ngày bắt đầu; ngày mô phỏng phải nhất quán trong toàn demo. |
| BR-CV-001 | count theo frame khác với số cá thể duy nhất của video. |
| BR-AI-001 | prediction phải lưu model/version và thời điểm. |
| BR-AI-002 | recommendation phải có evidence và giới hạn áp dụng. |
| BR-CTRL-001 | AI Service không phát lệnh actuator trực tiếp. |
| BR-CTRL-002 | Automatic mode phải có policy, safety limits, manual override và audit. |
| BR-CTRL-003 | sensor invalid/stale thì không dùng giá trị đó để kích hoạt điều khiển thông thường. |
| BR-CARE-001 | không hiển thị khuyến nghị thuốc/liều dùng do AI tự tạo. |

---

## 🔄 6. Luồng nghiệp vụ mức cao

### FL-01 — Tạo lứa nuôi

Đăng nhập → chọn farm/house → nhập thông tin flock → validate → lưu flock → khởi tạo cấu hình theo dõi → hiển thị chi tiết.

### FL-02 — Telemetry

Simulator/device → ingest API → validate/authenticate device → persist reading → update latest state → threshold/rule evaluation → alert nếu cần → dashboard.

### FL-03 — Video analysis

Upload → metadata/source validation → create analysis job → AI worker → persist result → job completed/failed → UI polling/refresh result.

### FL-04 — Automatic control

Telemetry → validity/freshness check → policy evaluation → safety validation → command dispatch → device acknowledgement/state feedback → verify result → audit/alert.

---

## 📌 7. Requirement traceability

Mỗi requirement phải được liên kết với:

- Module triển khai.
- API hoặc UI liên quan.
- Entity/table liên quan.
- Test case.
- Trạng thái: Draft/Approved/Implemented/Verified.

> ⚠️ Bảng traceability chi tiết được duy trì khi implementation bắt đầu; không đánh dấu `Verified` nếu chưa có bằng chứng test.
