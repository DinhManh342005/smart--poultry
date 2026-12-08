#!/usr/bin/env bash
# Adapter Antigravity (PreToolUse). Luật nằm ở scripts/agent_policy.sh.
# Contract: stdin = JSON {toolCall:{name,args}}, stdout = JSON {decision, reason}; exit 0.
# LƯU Ý: PreToolUse BẮT BUỘC phải có trường "decision" ("allow" | "deny" | "ask" | "force_ask").
# Trả về {} (thiếu decision) sẽ khiến Antigravity từ chối mọi tool call, kể cả read_file.
set -u
root=$(cd "$(dirname "$0")/../.." && pwd)
# shellcheck source=../../scripts/agent_policy.sh
. "$root/scripts/agent_policy.sh"

input=$(cat)
name=$(printf '%s' "$input" | jq -r '(.toolCall.name // "") | ascii_downcase')
cmd=$(printf '%s' "$input" | jq -r '.toolCall.args | (.CommandLine // .commandLine // .command // "")')
path=$(printf '%s' "$input" | jq -r '.toolCall.args | (.Path // .path // .TargetFile // .targetFile // .AbsolutePath // .absolutePath // .File // .file // "")')

res=""
if [ -n "$cmd" ]; then
  res=$(policy_check_cmd "$cmd")
elif [ -n "$path" ] && [[ "$name" =~ (write|edit|replace|create|delete|remove|patch|code_action) ]] && [[ ! "$name" =~ ^(read|view|list|grep|find) ]]; then
  [[ "$path" = /* ]] || path="$root/$path"
  res=$(policy_check_edit "$path")
fi

if [ -z "$res" ]; then
  echo '{"decision":"allow"}'
  exit 0
fi

kind=${res%%|*}; why=${res#*|}
if [ "$kind" = "deny" ]; then
  jq -n --arg r "Approval gate C: $why. Xem docs/ai-standard/00_APPROVAL_GATES.md" '{decision:"deny",reason:$r}'
else
  jq -n --arg r "Approval gate B: $why. Cần người dùng duyệt (docs/ai-standard/00_APPROVAL_GATES.md)." '{decision:"ask",reason:$r}'
fi
exit 0
