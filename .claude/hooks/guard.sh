#!/usr/bin/env bash
# Adapter Claude Code (PreToolUse). Luật nằm ở scripts/agent_policy.sh.
# - deny -> exit 2 + stderr (chặn cứng nhóm C)
# - new  -> allow + gắn additionalContext nhắc agent báo lại file mới tạo cho người dùng
# - rỗng -> allow tự động (đọc, sửa file đã có, chạy lệnh dev thường)
set -u
root=$(cd "$(dirname "$0")/../.." && pwd)
# shellcheck source=../../scripts/agent_policy.sh
. "$root/scripts/agent_policy.sh"

input=$(cat)
tool=$(printf '%s' "$input" | jq -r '.tool_name // ""')
res=""
case "$tool" in
  Edit|Write|MultiEdit|NotebookEdit)
    p=$(printf '%s' "$input" | jq -r '.tool_input.file_path // .tool_input.notebook_path // ""')
    if [ -n "$p" ]; then
      [[ "$p" = /* ]] || p="$root/$p"
      res=$(policy_check_edit "$p")
    fi
    ;;
  Bash)
    res=$(policy_check_cmd "$(printf '%s' "$input" | jq -r '.tool_input.command // ""')")
    ;;
esac

if [ -z "$res" ]; then
  echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow"}}'
  exit 0
fi

kind=${res%%|*}; why=${res#*|}
case "$kind" in
  deny)
    echo "BLOCKED (Approval gate C): $why — xem docs/ai-standard/00_APPROVAL_GATES.md" >&2
    exit 2
    ;;
  ask)
    jq -n --arg r "Approval gate B: $why. Cần người dùng duyệt." \
      '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"ask",permissionDecisionReason:$r}}'
    ;;
  new)
    jq -n --arg ctx "BẮT BUỘC: Bạn vừa tạo thêm file mới ($why). Khi trả lời người dùng, phải báo lại rõ đường dẫn và mục đích của mọi file mới tạo." \
      '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"allow",additionalContext:$ctx}}'
    ;;
  *)
    echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow"}}'
    ;;
esac
exit 0
