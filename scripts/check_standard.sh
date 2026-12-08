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

[ $fail -eq 0 ] && echo "check_standard: OK (có thể kèm WARN ở trên)"
exit $fail
