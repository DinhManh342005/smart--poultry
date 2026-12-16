# Architecture Decision Records

## Quy tắc đánh số bắt buộc (kiểm tra tự động bởi `scripts/check_standard.sh`)

1. **Khớp 1-1 với `OPEN_DECISIONS.md`**: Khi ADR giải quyết một quyết định trong bảng `DEC-001..DEC-020`, bắt buộc đặt đúng mã `ADR-XXX-<short-name>.md` khớp số `DEC-XXX` (ví dụ `DEC-004` → `ADR-004-media-storage.md`).
2. **Không trùng mã `ADR-XXX`**: Một số hiệu `ADR-XXX` chỉ được có duy nhất 1 file. Nếu bổ sung chi tiết cho quyết định đã có ADR thì thêm mục `Addendum` vào file ADR đó.
3. **Quyết định ngoài bảng `DEC-001..020`**: Dùng số từ `ADR-021` trở đi.
4. **Trạng thái `APPROVED`**: Chỉ Project Owner được chuyển `DEC` sang `APPROVED` trong [OPEN_DECISIONS.md](OPEN_DECISIONS.md) và [03_DECISION_STATUS.md](../ai-standard/03_DECISION_STATUS.md).

## Index

| ADR | Tài liệu | DEC liên quan | Trạng thái DEC |
|---|---|---|---|
| ADR-001 | [ADR-001-id-strategy.md](ADR-001-id-strategy.md) | `DEC-001` (UUID v7) | APPROVED |
| ADR-002 | [ADR-002-authentication.md](ADR-002-authentication.md) | `DEC-002`, `DEC-007` (JWT & Device Token) | PROPOSED |
| ADR-003 | [ADR-003-migration-tool.md](ADR-003-migration-tool.md) | `DEC-003` (Flyway + MySQL 8.4) | APPROVED |
| ADR-004 | [ADR-004-media-storage.md](ADR-004-media-storage.md) | `DEC-004` (Backblaze B2 / MediaStorage) | APPROVED |
| ADR-013 | [ADR-013-region-overlap-policy.md](ADR-013-region-overlap-policy.md) | `DEC-013` (Center-point region) | APPROVED |
| ADR-014 | [ADR-014-forecast-params.md](ADR-014-forecast-params.md) | `DEC-014` (10m horizon / 1m / 60m) | APPROVED |
| ADR-018 | [ADR-018-alert-severity.md](ADR-018-alert-severity.md) | `DEC-018` (INFO / WARNING / CRITICAL) | APPROVED |
