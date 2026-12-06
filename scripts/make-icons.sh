#!/usr/bin/env bash
# scripts/make-icons.sh — 로고 SVG 두 개로 웹 · 확장 아이콘을 전부 다시 만듦
# 실행: 저장소 맨 위(SceneCard)에서  bash scripts/make-icons.sh
# 필요: ImageMagick (맥: brew install imagemagick → magick 명령)
set -e
cd "$(dirname "$0")/.."                       # 어디서 실행해도 저장소 맨 위 기준

BIG=client/public/logo.svg                    # 원본 (48px 이상)
SMALL=client/public/logo-small.svg            # 작은 크기용 (선 굵게)
IM=$(command -v magick || command -v convert) # ImageMagick 7은 magick, 6은 convert

# 웹: 탭 아이콘은 작게 보이니까 small을 그대로 씀 (SVG라 변환 없음)
cp "$SMALL" client/public/favicon.svg
# 웹: 폰 홈 화면에 추가할 때 쓰는 아이콘 (iOS는 PNG만)
"$IM" -background none -density 384 "$BIG" -resize 180x180 client/public/apple-touch-icon.png

# 확장: 크롬은 PNG만 받음. 16 · 32는 small, 48 · 128은 big
mkdir -p extension/icons
for s in 16 32; do "$IM" -background none -density 384 "$SMALL" -resize ${s}x${s} extension/icons/icon$s.png; done
for s in 48 128; do "$IM" -background none -density 384 "$BIG" -resize ${s}x${s} extension/icons/icon$s.png; done

echo "아이콘 생성 완료: client/public/favicon.svg · apple-touch-icon.png · extension/icons/icon{16,32,48,128}.png"
