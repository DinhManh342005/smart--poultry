#!/usr/bin/env bash
# Áp CORS rules cho bucket Backblaze B2 (S3-compatible API) từ infra/b2-cors-rules.json.
# Key được nhập ẩn, chỉ nằm trong biến môi trường của tiến trình này; không ghi ra file/log.
# Cần key có capability writeBuckets (thường là Master Application Key) — chỉ dùng 1 lần.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
rules_file="$root/infra/b2-cors-rules.json"
env_file="$root/infra/.env"

bucket="${1:-}"
if [ -z "$bucket" ] && [ -f "$env_file" ]; then
  bucket=$(grep -E '^S3_BUCKET=' "$env_file" | head -n1 | cut -d= -f2- | tr -d '"' || true)
fi
if [ -z "$bucket" ]; then
  echo "Không tìm thấy tên bucket. Dùng: $0 <bucket-name>" >&2
  exit 1
fi

echo "Bucket: $bucket"
echo "Rules : $rules_file"
echo
read -r -p "B2 keyID (Master hoặc key có quyền writeBuckets): " key_id
read -r -s -p "B2 applicationKey (ẩn khi gõ): " app_key
echo

export B2_APPLICATION_KEY_ID="$key_id"
export B2_APPLICATION_KEY="$app_key"
unset key_id app_key

b2() { uvx --from b2 b2 "$@"; }

echo "Đang cập nhật CORS rules..."
b2 bucket update --cors-rules "$(cat "$rules_file")" "$bucket" >/dev/null

echo "CORS rules hiện tại của bucket:"
b2 bucket get "$bucket" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin).get("corsRules", []), indent=2))'

unset B2_APPLICATION_KEY_ID B2_APPLICATION_KEY
echo "Xong. F5 trang web rồi upload lại."
