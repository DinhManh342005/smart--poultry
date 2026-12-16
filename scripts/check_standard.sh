#!/usr/bin/env bash
# Kiểm tra ranh giới an toàn của Smart Poultry. Exit != 0 nếu vi phạm cứng.
# Chạy: bash scripts/check_standard.sh   (CI chạy lại script này)
set -u
cd "$(dirname "$0")/.."
fail=0

# 1. AI Service không được điều khiển thiết bị (docs/ai-standard/01 điều 1)
if grep -rnEi --include=*.py '^\s*(import|from)\s+(paho|asyncio_mqtt|aiomqtt|gmqtt|serial|pyserial|RPi|gpiozero)|device_adapter|actuator_client|publish_command' services/ai/app; then
  echo "FAIL: AI Service import/gọi thành phần điều khiển thiết bị" >&2; fail=1
fi

# 2. Không track file secret / khóa / weights
bad=$(git ls-files | grep -E '(^|/)\.env$|\.pem$|\.key$|id_rsa|\.pt$|\.onnx$|\.safetensors$' || true)
if [ -n "$bad" ]; then echo "FAIL: file nhạy cảm đang được track:" >&2; echo "$bad" >&2; fail=1; fi

# 3. Migration không được dùng cú pháp khác engine (MySQL). Cảnh báo, chưa chặn vì DB chưa chốt.
if grep -lE 'CREATE EXTENSION|TIMESTAMPTZ|gen_random_uuid' services/backend/src/main/resources/db/migration/*.sql >/dev/null 2>&1; then
  echo "WARN: migration chứa cú pháp PostgreSQL trong khi hệ thống dùng MySQL (xem docs/ai-standard/03_DECISION_STATUS.md)" >&2
fi

# 4. Cảnh báo ngưỡng hardcode (docs/ai-standard/01 điều 9)
if grep -rnE --include=*.py '(min|max)_temp_[0-9]+C' services/ai/app; then
  echo "WARN: ngưỡng nhiệt độ hardcode (DEC-016)" >&2
fi

# 5. Số bảng trong TEAM_HANDOFF khớp migration
n=$(cat services/backend/src/main/resources/db/migration/*.sql | grep -ciE '^\s*create table')
if ! grep -q "($n tables" TEAM_HANDOFF.md; then
  echo "WARN: TEAM_HANDOFF.md không ghi đúng số bảng ($n)" >&2
fi

# 6. Không được trùng số hiệu ADR-XXX trong docs/decisions/
dup_adrs=$(ls docs/decisions/ADR-[0-9][0-9][0-9]-*.md 2>/dev/null | sed -E 's|.*/(ADR-[0-9]{3})-.*|\1|' | sort | uniq -d || true)
if [ -n "$dup_adrs" ]; then
  echo "FAIL: Trùng số hiệu ADR trong docs/decisions/: $dup_adrs (mỗi mã chỉ được có 1 file)" >&2
  fail=1
fi

# 7. ADR-001..ADR-020 phải khớp mã DEC-XXX tồn tại trong OPEN_DECISIONS.md
for adr_file in docs/decisions/ADR-[0-9][0-9][0-9]-*.md; do
  [ -e "$adr_file" ] || continue
  num=$(basename "$adr_file" | sed -E 's/^ADR-([0-9]{3})-.*/\1/')
  if [ "$((10#$num))" -le 20 ]; then
    if ! grep -q "| DEC-$num |" docs/decisions/OPEN_DECISIONS.md; then
      echo "FAIL: $adr_file không khớp mục DEC-$num trong docs/decisions/OPEN_DECISIONS.md" >&2
      fail=1
    fi
  fi
done

# 8. Không hardcode đường dẫn máy cá nhân / Windows trong cấu hình dùng chung
for cfg in .agents/hooks.json .claude/settings.json Makefile infra/compose.yaml; do
  [ -f "$cfg" ] || continue
  if grep -nE 'C:/|C:\\|/Users/|/home/[a-zA-Z0-9._-]+/' "$cfg"; then
    echo "FAIL: $cfg chứa đường dẫn tuyệt đối của máy cá nhân/OS riêng (phải dùng đường dẫn tương đối cross-platform)" >&2
    fail=1
  fi
done

# 9. Không commit build artifact Python hoặc lockfile sai chuẩn (web dùng npm + package-lock.json)
junk=$(git ls-files | grep -E '\.egg-info/|apps/web/pnpm-lock\.yaml$|apps/web/yarn\.lock$' || true)
if [ -n "$junk" ]; then
  echo "FAIL: File rác / sai package manager đang được track trong Git:" >&2
  echo "$junk" >&2
  fail=1
fi

[ $fail -eq 0 ] && echo "check_standard: OK (có thể kèm WARN ở trên)"
exit $fail
