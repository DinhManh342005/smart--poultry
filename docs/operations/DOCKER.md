# 🐳 DOC-14 — Docker & Hạ tầng cục bộ

Hướng dẫn khởi tạo và chạy hệ thống Smart Poultry bằng Docker Compose cho thành viên mới vào dự án.

---

## 📦 1. Điều kiện trước

Đảm bảo máy đã cài:

| Công cụ | Lệnh kiểm tra | Lưu ý |
|---------|---------------|-------|
| Docker | `docker --version` | Phiên bản 20.x trở lên |
| Docker Compose | `docker compose version` | Đi kèm Docker Desktop hoặc cài riêng |
| Git | `git --version` | Để clone repo |

Nếu chưa có: tải tại [docker.com](https://www.docker.com/).

---

## 🔧 2. Chuẩn bị file môi trường (bắt buộc)

File `infra/.env.example` đã có sẵn. Bạn **phải sao chép** thành `infra/.env` và sửa giá trị cho phù hợp trước khi chạy:

```bash
cd **/smart-poultry
cp infra/.env.example infra/.env
```

Sau đó mở `infra/.env` và đổi các giá trị `change_me_...` thành giá trị thực. **Không commit file `.env`**.

Nội dung mẫu:

```env
# MySQL
MYSQL_PORT=3306
MYSQL_PASSWORD=change_me_local
MYSQL_ROOT_PASSWORD=change_me_root_local

# Backend (host port -> container 8080)
BACKEND_PORT=8080
JWT_SECRET=change_me_jwt_secret_min_32_chars

# AI Service (host port -> container 8001)
AI_SERVICE_PORT=8001

# Web (host port -> container 80)
WEB_PORT=5173
```

---

## ▶️ 3. Chạy hệ thống

Tất cả lệnh chạy ở thư mục gốc repo `smart-poultry`.

### Khởi động MySQL (chỉ cần DB)

```bash
make infra-up
```

Hoặc chạy trực tiếp docker compose:

```bash
docker compose -f infra/compose.yaml up -d
```

### Khởi động tất cả (MySQL + Backend + AI + Web)

```bash
docker compose -f infra/compose.yaml up -d --build
```

Kiểm tra container đang chạy:

```bash
docker compose -f infra/compose.yaml ps
```

### Dừng hệ thống

```bash
make infra-down
```

Hoặc:

```bash
docker compose -f infra/compose.yaml down
```

### Xóa toàn bộ (bao gồm volume dữ liệu MySQL)

```bash
docker compose -f infra/compose.yaml down -v
```

> ⚠️ Lệnh trên sẽ xóa dữ liệu MySQL đã lưu. Chỉ dùng khi muốn bắt đầu lại từ đầu.

---

## 🌐 4. Các port và giao tiếp mạng Docker

| Dịch vụ | Container port | Host port (mặc định) | Gọi từ máy Host (trình duyệt / `curl`) | Gọi nội bộ giữa các Container |
|---------|----------------|----------------------|----------------------------------------|-------------------------------|
| MySQL | 3306 | `${MYSQL_PORT}` (3306) | `localhost:3306` | `mysql:3306` |
| Backend (Spring Boot) | 8080 | `${BACKEND_PORT}` (8080) | `http://localhost:8080` | `http://backend:8080` |
| AI Service (FastAPI) | 8001 | `${AI_SERVICE_PORT}` (8001) | `http://localhost:8001` | `http://ai:8001` (`AI_SERVICE_URL`) |
| Web (React) | 80 | `${WEB_PORT}` (5173) | `http://localhost:5173` | `http://web:80` |

**Lưu ý riêng cho container `ai` (model `.pt`):**
- File trọng số `.pt` **không commit vào Git** (`.gitignore` chặn `**/*.pt`), nên thành viên khác clone repo về **vẫn chạy toàn bộ dự án bình thường** mà không cần chép tay file `.pt`.
- `compose.yaml` tự động mount `services/ai/artifacts/models` và `services/ai/artifacts/annotated` vào `/app/artifacts/...` cùng volume `ai_hf_cache` cho Hugging Face (`amazon/chronos-bolt-tiny`).
- Thứ tự tự nạp model YOLO của AI service:
  1. `chicken_yolov11s_finetuned.pt` (bản fine-tune đa chuồng `mAP@0.5 = 0.9537`, nếu có sẵn trên máy)
  2. `chicken_yolov11s.pt` (nếu có sẵn, hoặc **tự động tải từ Hugging Face Hub** khi `AUTO_DOWNLOAD_MODELS=true`)
  3. Chế độ `mock` an toàn nếu không có mạng và không có file local (container vẫn lên healthy bình thường).

---

## 🧪 5. Kiểm tra dịch vụ đang chạy

Backend health:

```bash
curl http://localhost:8080/api/v1/health
```

AI service health:

```bash
curl http://localhost:8001/internal/v1/health
```

Web:

```bash
curl -I http://localhost:5173
```

---

## 🧹 6. Lệnh hay dùng

| Mục đích | Lệnh |
|----------|------|
| Xem log tất cả container | `docker compose -f infra/compose.yaml logs -f` |
| Xem log một dịch vụ (ví dụ backend) | `docker compose -f infra/compose.yaml logs -f backend` |
| Restart một dịch vụ | `docker compose -f infra/compose.yaml restart backend` |
| Xây lại image backend | `docker compose -f infra/compose.yaml build backend` |
| Xóa container dừng + mạng không dùng | `docker system prune` |

---

## ❗ 7. Lưu ý cho thành viên mới

- **Không commit `infra/.env`** — file này đã trong `.gitignore`. Chỉ commit `infra/.env.example`.
- Nếu đổi port trong `.env`, hãy thông báo các thành viên khác để tránh xung đột cổng.
- Backend cần MySQL healthy mới khởi động, nên nếu chạy `--build` lần đầu có thể cần đợi một chút.
- Nếu gặp lỗi port đã bị dùng, hãy kiểm tra `.env` hoặc đóng ứng dụng khác đang chiếm cổng đó.

---

## 📎 8. Tham khảo thêm

- [`Makefile`](../../Makefile): `make up`, `make down`, `make infra-up`, `make infra-down`
- [`infra/compose.yaml`](../../infra/compose.yaml): định nghĩa toàn bộ dịch vụ
- [`infra/.env.example`](../../infra/.env.example): mẫu biến môi trường
