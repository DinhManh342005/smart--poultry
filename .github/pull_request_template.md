## Summary

## Task
- Task ID: TASK-XXX
- Requirement IDs: REQ-XXX, REQ-YYY
- PR link: (để trống khi tạo)

## Modules changed
- 

## Tests and results
- Command: `make <target>`
- Result: Pass / Fail

## Contracts/docs updated
- API_CONTRACT.md: 
- DATA_ARCHITECTURE.md: 
- Spec liên quan: 

## Risks/follow-up
- 

## Checklist
- [ ] Đã đọc docs liên quan trước khi code
- [ ] Nhánh đặt tên theo `feature/<module>-<short-name>`
- [ ] Đã chạy build/lint/test
- [ ] Đã cập nhật docs nếu hợp đồng/hành vi thay đổi
- [ ] Không commit secret/.env/raw dataset
- [ ] Có ít nhất 1 reviewer
- [ ] Thay đổi nhóm B (contract, migration, dependency, auth, infra, ngưỡng/policy) đã được duyệt: <ai/ở đâu>
- [ ] Không đụng nhóm C (điều khiển thiết bị trực tiếp, AUTOMATIC, hardcode ngưỡng, tự duyệt DEC)
- [ ] `bash scripts/check_standard.sh` pass
- [ ] Phần chưa test / chỉ mock được nêu rõ ở mục Risks
