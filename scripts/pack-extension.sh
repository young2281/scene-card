#!/usr/bin/env bash
# scripts/pack-extension.sh — 익스텐션 zip 두 개 만들기 (12/7)
#   _release/scenecard-extension-<버전>-class.zip : 수업용 (zip 풀어서 "압축해제된 확장 프로그램 로드")
#        manifest "key" 유지 → 누가 설치해도 같은 ID → 구글 로그인 Redirect URL 하나로 됨
#   _release/scenecard-extension-<버전>-store.zip : 웹스토어 업로드용
#   client/public/downloads/scenecard-extension.zip : 웹 /extension 페이지 다운로드용 (= 수업용과 같은 파일)
#        "key" 뺌 (스토어는 key가 있으면 거절, ID는 스토어가 정함)
# 둘 다: localhost 권한 · config.example.js · .gitignore · .DS_Store · tests/ 빼기
# 쓰는 법: 저장소 맨 위에서  bash scripts/pack-extension.sh
# ⚠️ extension/config.js의 API_BASE가 배포 서버(https://…)여야 함. localhost면 멈춤
set -euo pipefail
cd "$(dirname "$0")/.."

SRC=extension
OUT=_release
mkdir -p "$OUT"

# 1) config.js 확인 (값은 화면에 안 찍음)
if ! grep -q 'API_BASE *= *"https://' "$SRC/config.js"; then
  echo "❌ extension/config.js의 API_BASE가 https 배포 주소가 아니에요 (localhost면 설치한 사람이 서버에 못 붙어요)"; exit 1
fi
if grep -qiE 'sb_secret|service_role' "$SRC/config.js"; then
  echo "❌ config.js에 secret 키가 있어요. publishable 키만 넣어 주세요"; exit 1
fi

VERSION=$(python3 -c "import json;print(json.load(open('$SRC/manifest.json'))['version'])")

pack() { # $1 = class | store
  local kind=$1 tmp
  tmp=$(mktemp -d)
  cp -R "$SRC/." "$tmp/"
  rm -f "$tmp/config.example.js" "$tmp/.gitignore"
  rm -rf "$tmp/tests" # 12/8: 테스트 파일은 개발용이라 zip에서 뺌 (node --test로만 돌림)
  find "$tmp" -name ".DS_Store" -delete
  # manifest 고치기: localhost 권한 빼기 (+ 스토어용은 key 빼기)
  python3 - "$tmp/manifest.json" "$kind" <<'PY'
import json, sys
path, kind = sys.argv[1], sys.argv[2]
m = json.load(open(path))
m["host_permissions"] = [h for h in m.get("host_permissions", []) if "localhost" not in h]
if kind == "store":
    m.pop("key", None)
json.dump(m, open(path, "w"), ensure_ascii=False, indent=2)
PY
  local zipfile="$OUT/scenecard-extension-$VERSION-$kind.zip"
  (cd "$tmp" && zip -qr "$tmp.zip" .) # 임시 폴더 옆에 만든 뒤
  cp "$tmp.zip" "$zipfile"             # 결과 폴더로 복사 (기존 zip은 덮어씀)
  rm -rf "$tmp" "$tmp.zip"
  echo "✅ $zipfile ($(unzip -l "$zipfile" | tail -1 | awk '{print $2}')개 파일)"
}

pack class
pack store

# 웹 다운로드용: 수업용 zip을 client/public/downloads에 복사 + 웹에 보이는 버전 맞추기 (12/7)
#   커밋 · 푸시하면 Vercel이 https://scene-card.vercel.app/downloads/scenecard-extension.zip 으로 내보냄
mkdir -p client/public/downloads
cp "$OUT/scenecard-extension-$VERSION-class.zip" client/public/downloads/scenecard-extension.zip
python3 - "$VERSION" <<'PY'
import re, sys
p = "client/src/config/extension.ts"
s = open(p).read()
s = re.sub(r'EXTENSION_VERSION = "[^"]*"', f'EXTENSION_VERSION = "{sys.argv[1]}"', s)
open(p, "w").write(s)
PY
echo "🌐 웹 다운로드 갱신: client/public/downloads/scenecard-extension.zip (버전 $VERSION) → 커밋 · 푸시하면 반영"

# 수업용 ID (Supabase Redirect URLs에 https://<ID>.chromiumapp.org/ 로 등록)
KEY=$(python3 -c "import json;print(json.load(open('$SRC/manifest.json')).get('key',''))")
if [ -n "$KEY" ]; then
  ID=$(echo "$KEY" | base64 --decode | shasum -a 256 2>/dev/null | head -c32 | tr '0-9a-f' 'a-p' || true)
  [ -z "$ID" ] && ID=$(echo "$KEY" | base64 --decode | sha256sum | head -c32 | tr '0-9a-f' 'a-p')
  echo "🔑 수업용 · 개발용 익스텐션 ID: $ID"
  echo "   Supabase Redirect URL: https://$ID.chromiumapp.org/"
fi
