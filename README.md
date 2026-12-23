# hakertonSJ26-fr-web

제출용 웹. 설계 문서는 `hakertonSJ26-docs`. 앱 소스의 원본은 `hakertonSJ26-frontend`이고, 이 레포는 그 Expo 앱을 웹으로 빌드해 Vercel에 올린다.

## frontend 변경 가져오기
```bash
./scripts/sync-from-frontend.sh   # ../hakertonSJ26-frontend 의 HEAD를 복사
```
여기서 앱 코드를 직접 고치지 않는다. frontend에서 고치고 가져온다.

## 로컬 빌드
```bash
npm ci
EXPO_PUBLIC_API_URL=https://<backend 주소> npm run build   # dist/ 생성
npx serve dist
```

## Vercel
- 레포를 Import하면 `vercel.json`대로 빌드한다(Framework: Other, 출력 `dist`).
- Environment Variables에 `EXPO_PUBLIC_API_URL`(backend 공개 주소)을 넣는다. 빌드할 때 들어가므로 바꾸면 Redeploy한다.
- backend의 `CORS_ALLOWED_ORIGINS`에 Vercel 주소(`https://<프로젝트>.vercel.app`)를 넣어야 웹에서 API를 부를 수 있다.
