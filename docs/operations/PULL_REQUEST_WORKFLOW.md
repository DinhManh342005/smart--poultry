# DOC-13 — Pull Request Workflow

Hướng dẫn tạo và duyệt Pull Request (PR) trong smart-poultry.

---

## 🔄 1. Trước khi code

Luôn pull code mới nhất trước khi bắt đầu:

```bash
git checkout main
git pull origin main
git checkout -b feature/<module>-<short-name>
```

Ví dụ nhánh: `feature/backend-farm-crud`, `fix/iot-telemetry-dedup`.

Sau đó code, sau khi xong:

```bash
git add .
git commit -m "feat: mô tả thay đổi ngắn gọn"
git push origin <tên-nhánh>
```

---

## 🚀 2. Mở Pull Request

1. Push nhánh lên remote (lệnh trên đã làm).
2. Vào GitHub/GitLab, mở PR nhắm vào `main`.
3. Điền mẫu PR (xem [pull_request_template.md](../../.github/pull_request_template.md)).
4. Gắn nhãn (ví dụ: `backend`, `web`, `ai`, `iot`, `docs`).
5. Gán 1 người trong nhóm làm reviewer.

**Thông tin cần có trong PR (gọn gàng):**

- Task ID: `TASK-XXX`
- Requirement IDs: `REQ-XXX`, `REQ-YYY`
- Modules changed: file/thư mục nào sửa
- Tests and results: lệnh chạy + kết quả
- Contracts/docs updated: đã cập nhật API contract hay chưa
- Risks/follow-up: rủi ro hoặc việc cần làm sau

Không cần quá chi tiết, viết đủ để reviewer hiểu là được.

---

## 👀 3. Review và duyệt

Reviewer nhìn qua:

- Đáp ứng requirement chưa?
- Scope có bị lan rộng không?
- API/DB contract có khớp không?
- Test có chạy được không?
- Có commit secret hay `.env` không?

Reviewer comment trên PR, người tạo sửa xong rồi duyệt merge.

---

## 🔀 4. Merge PR

- Chỉ merge sau khi review xong và test pass.
- Sau merge, xóa nhánh feature để repo sạch.

---

## 📝 5. Cập nhật task sau merge

Cập nhật trạng thái task trong [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md):

| Task ID | Status | PR link | Test result |
|---------|--------|---------|-------------|
| TASK-XXX | Verified | link PR | Pass |

---

## ⚠️ Quy tắc nhớ nhé

- Không commit `.env`, secret, token, model weights, raw dataset.
- Không merge PR của chính mình (khuyến khích review chéo).
- Không đánh dấu task xong chỉ vì code compile; phải có test.
