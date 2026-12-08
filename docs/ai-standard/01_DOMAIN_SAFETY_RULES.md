# 01 — Domain Safety Rules

Nguồn: [IOT_AND_CONTROL_SPECIFICATION](../specifications/iot-control/IOT_AND_CONTROL_SPECIFICATION.md) §5-7, [OPEN_DECISIONS](../decisions/OPEN_DECISIONS.md). Khi spec đổi, spec thắng; cập nhật file này.

## Điều khiển và thiết bị

1. AI Service **không bao giờ** gọi device adapter hay publish lệnh actuator. Luồng bắt buộc: AI → recommendation → (người dùng chấp nhận | policy engine) → safety validation → Control Service → device adapter → ACK → xác minh trạng thái.
2. Recommendation được chấp nhận phải đi qua mọi bước validate như một lệnh thường.
3. Không hành động tự động từ dữ liệu cảm biến cũ hoặc không hợp lệ.
4. Hard safety bounds tách riêng với ngưỡng vận hành.
5. Bắt buộc có: hysteresis/deadband, thời gian bật/tắt tối thiểu, command timeout + ACK, chống lệnh xung đột trên cùng actuator.
6. Phải có safe state mỗi thiết bị khi mất kết nối **trước khi** bật AUTOMATIC. DEC-015 còn OPEN, nên agent không triển khai hay bật AUTOMATIC.
7. Mỗi quyết định tự động ghi lý do và policy version. Chuyển mode và manual override đều được audit.
8. Manual override và trạng thái AUTOMATIC phải hiển thị.

## Dữ liệu và AI

9. Không hardcode ngưỡng nhiệt/ẩm phổ quát. Ngưỡng lấy từ cấu hình có phiên bản và trích dẫn (DEC-016).
10. Không trình bày dữ liệu mô phỏng hay công khai như quan sát trang trại thật. Gắn nhãn nguồn.
11. Không thay inference thật bằng giá trị cứng.
12. Mọi response AI có `model_version`, `generated_at`, `request_id`.

## Bảo mật và truy cập

13. Phân quyền theo vai trò cộng phạm vi farm/house (DEC-020 OPEN). Không bypass.
14. Telemetry phải xác thực thiết bị (DEC-007 OPEN). Không tự thiết kế auth.
15. Không đưa secret vào source, log hay test fixture.

## Quy ước kỹ thuật

16. Thời gian UTC; DB `snake_case`; JSON backend `camelCase`; AI `/internal/v1` dùng `snake_case`.
17. Lazy import thư viện nặng (torch, ultralytics, opencv) ở module AI để health chạy khi thiếu model.

## Việc bị chặn bởi quyết định chưa duyệt

| Việc | Chờ |
|---|---|
| Bật AUTOMATIC, logic safe state | DEC-015 |
| `/iot/telemetry` có auth | DEC-007 |
| Ngưỡng vận hành | DEC-016 |
| Phạm vi truy cập theo house | DEC-020 |

## Kiểm tra tự động

`scripts/check_standard.sh` kiểm tra điều 1 (import trong `services/ai/app`) và cảnh báo điều 9. Điều còn lại cần test và review.
