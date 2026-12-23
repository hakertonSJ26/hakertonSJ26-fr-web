#!/usr/bin/env bash
# hakertonSJ26-frontend 의 최신 커밋(HEAD)을 이 레포로 복사한다. 이 레포만의 파일은 지키고, 앱 소스는 frontend가 원본이다.
set -euo pipefail
cd "$(dirname "$0")/.."
FE="${FRONTEND_DIR:-../hakertonSJ26-frontend}"
rm -rf src assets public
git -C "$FE" archive HEAD -- App.tsx index.ts app.json tsconfig.json package.json package-lock.json src assets public | tar -x
node -e '
const fs=require("fs");const p=JSON.parse(fs.readFileSync("package.json"));
p.scripts.build="expo export --platform web --output-dir dist";
p.engines={node:">=22.13"};
fs.writeFileSync("package.json",JSON.stringify(p,null,2)+"\n");'
echo "frontend $(git -C "$FE" rev-parse --short HEAD) 반영 완료"
