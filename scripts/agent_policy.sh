#!/usr/bin/env bash
# Policy dùng chung cho Claude Code (.claude/hooks/guard.sh) và Antigravity (.agents/hooks/guard.sh).
# Triển khai docs/ai-standard/00_APPROVAL_GATES.md (chế độ nới lỏng: tự do đọc, sửa, tạo file và chạy lệnh dev;
# chỉ chặn cứng thao tác lộ secret hoặc phá hủy dữ liệu/lịch sử Git; khi tạo file mới phải báo lại cho người dùng).
#
# Dùng: source file này, rồi gọi
#   policy_check_edit <đường-dẫn-file>   |   policy_check_cmd "<lệnh shell>"
# Kết quả in ra:
#   "deny|<lý do>" : chặn cứng (nhóm C)
#   "new|<file>"   : cho phép tạo file mới + nhắc agent báo lại cho người dùng
#   "" (rỗng)      : cho phép tự động (đọc, sửa file đã có, chạy lệnh dev thường)

policy_check_edit() {
  local f="$1" base
  [ -z "$f" ] && return
  base=$(basename "$f")
  case "$base" in
    .env|.env.*) [ "$base" = ".env.example" ] || { echo "deny|ghi vào file secret $f"; return; } ;;
    *.pem|*.key|id_rsa*|*.p12|*.jks) echo "deny|ghi vào file khóa $f"; return ;;
  esac
  if [ ! -e "$f" ]; then
    echo "new|$f"
    return
  fi
}

policy_check_cmd() {
  local cmd="$1"
  grep -qE 'git +push.*(--force|-f( |$)|--force-with-lease)' <<<"$cmd" && { echo "deny|force push"; return; }
  grep -qE 'git +(commit|push).*--no-verify' <<<"$cmd" && { echo "deny|--no-verify"; return; }
  grep -qE 'git +reset +--hard' <<<"$cmd" && { echo "deny|git reset --hard"; return; }
  grep -qE 'docker +compose.* down.* -v|docker +volume +(rm|prune)' <<<"$cmd" && { echo "deny|xóa volume dữ liệu"; return; }
  grep -qE 'ddl-auto[= ]+(update|create)|DDL_AUTO=(update|create)' <<<"$cmd" && { echo "deny|ddl-auto update/create"; return; }
  grep -qE 'rm +-[a-zA-Z]*r[a-zA-Z]* +(/|~|\$HOME)( |$)' <<<"$cmd" && { echo "deny|rm -rf diện rộng"; return; }
  grep -qE '(^|[;&|[:space:]])(cat|cp|git +add)[[:space:]].*(\.env([[:space:]]|$)|\.pem|id_rsa)' <<<"$cmd" && { echo "deny|đụng vào file secret"; return; }
}
