#!/usr/bin/env bash
# 지도찾기 배포 스크립트
#   ./deploy.sh                 → dist 재구성 + Cloudflare Pages 배포
#   ./deploy.sh "커밋 메시지"     → git 커밋·푸시까지 함께
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

# 1) (선택) git 커밋·푸시 — 인자로 메시지를 주면 실행
if [[ $# -ge 1 && -n "${1:-}" ]]; then
  git add -A
  if git diff --cached --quiet; then
    echo "· 변경 없음 — 커밋 생략"
  else
    git commit -m "$1"
    git push
    echo "✓ git push 완료"
  fi
fi

# 2) 배포본(dist) 재구성 — 앱 파일만
rm -rf dist && mkdir -p dist/assets dist/data
cp index.html manifest.webmanifest sw.js dist/
cp assets/app.js assets/app.css assets/icon.svg dist/assets/
cp data/sgg_matrix.json data/sgg.geojson data/dong_matrix.json data/dong.geojson dist/data/
echo "✓ dist 재구성 ($(find dist -type f | wc -l | tr -d ' ')개 파일, $(du -sh dist | cut -f1))"

# 3) Cloudflare Pages 배포
wrangler pages deploy dist --project-name=jido-finder --branch=main --commit-dirty=true

echo ""
echo "🌐 https://jido-finder.pages.dev/"
