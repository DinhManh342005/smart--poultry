#!/usr/bin/env bash
# Policy dùng chung cho Claude Code (.claude/hooks/guard.sh) và Antigravity (.agents/hooks/guard.sh).
# Triển khai docs/ai-standard/00_APPROVAL_GATES.md. Chỉnh luật ở ĐÂY, không chỉnh trong adapter.
#
# Dùng: source file này, rồi gọi
#   policy_check_edit <đường-dẫn-file>   |   policy_check_cmd "<lệnh shell>"
# In ra một dòng "deny|<lý do>" (nhóm C) hoặc "ask|<lý do>" (nhóm B); không in gì nếu cho qua (nhóm A).

policy_check_edit() {
  local f="$1" base
  base=$(basename "$f")
  case "$base" in
    .env|.env.*) [ "$base" = ".env.example" ] || { echo "deny|ghi vào file secret $f"; return; } ;;
    *.pem|*.key|id_rsa*|*.p12|*.jks) echo "deny|ghi vào file khóa $f"; return ;;
  esac
  if [[ "$f" == */db/migration/V*.sql ]]; then
    if [ -e "$f" ]; then echo "deny|sửa migration đã tồn tại $f (chỉ thêm V<n+1>)"; else echo "ask|tạo migration mới $f"; fi
    return
  fi
  case "$f" in
    */docs/contracts/*|*/docs/decisions/*|*/iot/contracts/*) echo "ask|đổi hợp đồng/quyết định: $f" ;;
    */pom.xml|*/pyproject.toml|*/package.json|*/uv.lock|*/package-lock.json) echo "ask|đổi dependency: $f" ;;
    */infra/*|*/Dockerfile|*/.github/*|*/.claude/*|*/.agents/*|*/scripts/agent_policy.sh|*/scripts/check_standard.sh) echo "ask|đổi infra/CI/cấu hình agent: $f" ;;
    */src/main/resources/application*.yml|*/src/main/resources/application*.properties) echo "ask|đổi cấu hình runtime: $f" ;;
  esac
}

policy_check_cmd() {
  local cmd="$1"
  grep -qE 'git +push.*(--force|-f( |$)|--force-with-lease)' <<<"$cmd" && { echo "deny|force push"; return; }
  grep -qE 'git +(commit|push).*--no-verify' <<<"$cmd" && { echo "deny|--no-verify"; return; }
  grep -qE 'git +reset +--hard' <<<"$cmd" && { echo "deny|git reset --hard"; return; }
  grep -qE 'docker +compose.* down.* -v|docker +volume +(rm|prune)' <<<"$cmd" && { echo "deny|xóa volume dữ liệu"; return; }
  grep -qE 'ddl-auto[= ]+(update|create)|DDL_AUTO=(update|create)' <<<"$cmd" && { echo "deny|ddl-auto update/create"; return; }
  grep -qE 'rm +-[a-zA-Z]*r[a-zA-Z]* +(/|~|\$HOME)( |$)' <<<"$cmd" && { echo "deny|rm -rf diện rộng"; return; }
  grep -qE '(cat|cp|git +add).*(\.env( |$)|\.pem|id_rsa)' <<<"$cmd" && { echo "deny|đụng vào file secret"; return; }
  grep -qE '(npm|pnpm|yarn) +(install|add|i) +[^-]|uv +add|pip +install|\./mvnw.*dependency:' <<<"$cmd" && { echo "ask|cài/thêm dependency: $cmd"; return; }
}
