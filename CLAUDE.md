# CLAUDE.md

@AGENTS.md

## Thứ tự ưu tiên khi chỉ dẫn xung đột

1. Yêu cầu an toàn và approval gates: [`docs/ai-standard/00_APPROVAL_GATES.md`](docs/ai-standard/00_APPROVAL_GATES.md), [`docs/ai-standard/01_DOMAIN_SAFETY_RULES.md`](docs/ai-standard/01_DOMAIN_SAFETY_RULES.md).
2. `AGENTS.md` và `docs/` (nguồn sự thật của dự án).
3. Superpowers skills (quy trình: brainstorming, plan, TDD, verification, review).

Skill không được dùng để vượt qua gate hoặc quy tắc an toàn. Khi một skill yêu cầu hành động thuộc nhóm B hoặc C, dừng lại và hỏi người dùng.

## Quy trình mặc định

- Tính năng mới hoặc đổi hành vi: `brainstorming` → `writing-plans` → `test-driven-development`.
- Lỗi: `systematic-debugging`.
- Trước khi nói "xong": `verification-before-completion`, rồi báo cáo theo [`docs/ai-standard/02_DEFINITION_OF_DONE.md`](docs/ai-standard/02_DEFINITION_OF_DONE.md).
- Kết thúc nhánh: `requesting-code-review`, `finishing-a-development-branch`.

## Enforcement

- `.claude/settings.json` gắn hook `PreToolUse` (`.claude/hooks/guard.sh`): chặn hành động nhóm C, hỏi xác nhận với nhóm B. Antigravity có hook tương đương ở `.agents/hooks.json`; cả hai gọi chung `scripts/agent_policy.sh`.
- `scripts/check_standard.sh` kiểm tra ranh giới an toàn; CI chạy lại script này.
