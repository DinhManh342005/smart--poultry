#!/usr/bin/env bash
# Adapter Antigravity (PreToolUse). Luật nằm ở scripts/agent_policy.sh.
# Contract: stdin = JSON {toolCall:{name,args}}, stdout = JSON {decision, reason}; exit 0.
# LƯU Ý: PreToolUse BẮT BUỘC phải có trường "decision" ("allow" | "deny" | "ask" | "force_ask").
set -u
root=$(cd "$(dirname "$0")/../.." && pwd)
# shellcheck source=../../scripts/agent_policy.sh
. "$root/scripts/agent_policy.sh"

input=$(cat)

if command -v jq >/dev/null 2>&1; then
  name=$(printf '%s' "$input" | jq -r '(.toolCall.name // "") | ascii_downcase')
  cmd=$(printf '%s' "$input" | jq -r '.toolCall.args | (.CommandLine // .commandLine // .command // "")')
  path=$(printf '%s' "$input" | jq -r '.toolCall.args | (.Path // .path // .TargetFile // .targetFile // .AbsolutePath // .absolutePath // .File // .file // "")')
else
  eval "$(
    printf '%s' "$input" | node -e '
      const fs = require("fs");
      let d = {};
      try { d = JSON.parse((fs.readFileSync(0, "utf8") || "{}").replace(/^\uFEFF/, "")); } catch {}
      const tc = d.toolCall || {};
      const a = tc.args || {};
      const q = (s) => JSON.stringify(String(s ?? ""));
      const name = String(tc.name || "").toLowerCase();
      const cmd = a.CommandLine || a.commandLine || a.command || "";
      const p = a.Path || a.path || a.TargetFile || a.targetFile || a.AbsolutePath || a.absolutePath || a.File || a.file || "";
      process.stdout.write(`name=${q(name)}\ncmd=${q(cmd)}\npath=${q(p)}\n`);
    '
  )"
fi

emit_json() {
  local decision="$1" reason="$2"
  if command -v jq >/dev/null 2>&1; then
    jq -n --arg d "$decision" --arg r "$reason" '{decision:$d,reason:$r}'
  else
    node -e 'console.log(JSON.stringify({decision: process.argv[1], reason: process.argv[2]}))' "$decision" "$reason"
  fi
}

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
case "$kind" in
  deny)
    emit_json "deny" "Chặn an toàn (nhóm C): $why. Xem docs/ai-standard/00_APPROVAL_GATES.md"
    ;;
  ask)
    emit_json "ask" "Cần xác nhận (nhóm B): $why."
    ;;
  new|*)
    echo '{"decision":"allow"}'
    ;;
esac
exit 0
