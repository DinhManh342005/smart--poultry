#!/usr/bin/env bash
# Adapter Claude Code. Luật nằm ở scripts/agent_policy.sh.
# exit 2 + stderr = chặn (nhóm C). JSON permissionDecision "ask" = hỏi xác nhận (nhóm B).
set -u
root=$(cd "$(dirname "$0")/../.." && pwd)
# shellcheck source=../../scripts/agent_policy.sh
. "$root/scripts/agent_policy.sh"

input=$(cat)
tool=$(printf '%s' "$input" | jq -r '.tool_name // ""')
res=""
case "$tool" in
  Edit|Write|MultiEdit|NotebookEdit)
    res=$(policy_check_edit "$(printf '%s' "$input" | jq -r '.tool_input.file_path // .tool_input.notebook_path // ""')") ;;
  Bash)
    res=$(policy_check_cmd "$(printf '%s' "$input" | jq -r '.tool_input.command // ""')") ;;
esac

[ -z "$res" ] && exit 0
kind=${res%%|*}; why=${res#*|}
if [ "$kind" = "deny" ]; then
  echo "BLOCKED (Approval gate C): $why — xem docs/ai-standard/00_APPROVAL_GATES.md" >&2
  exit 2
fi
jq -n --arg r "Approval gate B: $why. Cần người dùng duyệt (docs/ai-standard/00_APPROVAL_GATES.md)." \
  '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"ask",permissionDecisionReason:$r}}'
exit 0
