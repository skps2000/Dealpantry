# 딜팬트리

추천 상품과 식품 핫딜 링크 앱. 탭은 핫딜 · 담은상품 · 마이. 기획과 원칙은 `docs/PLAN.md`.

창고 화면은 2026-12-18에 뺐다. `src/features/pantry/`와 `src/lib/store.ts`·동기화 코드는 다시 쓸 수 있게 남겨 두었다.

## 구조

- `src/app/` expo-router 화면 · `src/features/` 기능 · `src/ui/` 토큰과 공용 컴포넌트 · `src/lib/` 저장소, 동기화, Firebase
- `shared/` 앱과 Worker가 함께 쓰는 타입, 품목 사전(`catalog.ts`), 제목 파서(`parse.ts`). 플랫폼 API를 쓰지 않는다
- `worker/` Cloudflare Worker + D1. 5분마다 뽐뿌 3개 게시판 RSS를 한 곳씩 돌아가며 수집(게시판마다 15분), Apify actor 결과 읽기(15분마다), 딜 API, 창고 동기화
- Firebase는 로그인(익명 → Apple 연결)에만 쓴다. DB는 D1이다

## 명령어

```bash
npm run typecheck && npm run lint && npx expo-doctor   # 앱
npm run typecheck --prefix worker                      # Worker
npm run db:local --prefix worker                       # 로컬 D1 마이그레이션
npm run dev --prefix worker                            # http://127.0.0.1:8787
curl http://127.0.0.1:8787/cdn-cgi/handler/scheduled   # 수집기 수동 실행 (지금 차례인 게시판 하나)
firebase emulators:start --only auth --project demo-dealpantry   # Java 21 필요
npm run ios                                            # 개발 빌드 (Expo Go 불가)
```

- CocoaPods는 `LANG=en_US.UTF-8`이 없으면 실패한다.
- Android 에뮬레이터는 `adb reverse`로 8081, 8787, 9099 포트를 연결한다.

## 추천 상품 관리

홈 맨 위 상품은 운영 D1의 `products` 테이블이다. Cloudflare 대시보드(D1 → dealpantry → products)에서 행을 고치면 앱 배포 없이 1분 안에 반영된다.

```bash
cd worker && npx wrangler d1 execute dealpantry --remote --command \
  "INSERT INTO products (title, mall, url, price, shipping, image_url, sort) VALUES ('상품명', '쇼핑몰', 'https://...', 12900, '무료배송', NULL, 0)"
```

`sort`가 작을수록 앞에 보이고, `active = 0`이면 숨긴다. 주소는 https만 된다.

## 규칙

- AI 기능은 넣지 않는다. 추후 다시 기획한다 (2026-12-17 결정).
- 상품과 핫딜은 누르면 바로 링크로 간다. 상세 화면을 만들지 않는다.
- `ios/`, `android/`는 생성물이다. 네이티브 설정은 `app.config.ts`에서 바꾼다.
- `firebase/live/`에 실제 설정 파일이 있으면 그것으로, 없으면 에뮬레이터 전용 demo 설정으로 빌드한다. 실제 파일은 커밋하지 않는다.
- React Native Firebase 27은 dynamic frameworks만 지원한다 (`useFrameworks: 'dynamic'`).
- 단위가격을 추정하지 않는다. 파서를 고치면 실제 RSS 제목으로 결과를 대조한다.
- 가격 비교(`shared/compare.ts`): 공산품은 같은 상품명·한 개 용량끼리 1개 가격으로, 신선식품은 품목·원산지가 같은 것끼리 100g당 가격으로 맞댄다. 원산지가 없으면 "원산지 미표기"끼리만 비교하고, 여러 원산지·여러 종 세트는 비교하지 않는다. 고기는 부위, 생선·해산물·귤은 종류, 양념 여부까지 같아야 비교한다.
- Worker가 직접 읽는 출처는 robots.txt가 허용하고 봇을 막지 않는 공개 RSS만 쓴다. 펨코(robots.txt 차단), 알구몬·퀘이사존·아카라이브·zod(봇 접속 403), 딜바다(RSS 금지), 어미새(Worker 요청에 403), 루리웹(Worker 요청에 무응답)은 쓰지 않는다 (2026-12-24 확인). 봇 이름을 속여 우회하지 않는다.
- 어미새(`/rt`)와 펨코는 직접 만든 Apify actor `skcho/korea-hotdeal-collector`의 결과로 받는다(`worker/src/apify.ts`, 2026-12-26 결정). 마지막으로 성공한 실행만 읽고, 실행과 예약은 Apify에서 한다. 읽기 토큰은 `cd worker && npx wrangler secret put APIFY_TOKEN`으로 넣으며 없으면 건너뛴다. actor의 출력 필드를 바꾸면 `ActorDeal`도 고친다.
- 출처를 바꾸면 `worker/src/collect.ts`의 `FEEDS`, `shared/types.ts`의 `SOURCE_LABEL`·`SOURCE_NOTE`, `web/support/`를 함께 고친다. 같은 딜이 여러 게시판에 있으면 먼저 올라온 글만 보여준다(`worker/src/deals.ts`).
- 창고 변경은 `src/lib/store.ts`의 `commit()`만 거친다. 되돌리기와 동기화가 여기에 달려 있다.
- Worker 무료 한도(요청당 쿼리 50개, CPU 10ms)를 넘지 않게 한다. 수집기는 제목이 그대로인 글을 다시 해석하지 않는다(`meta`의 `seen:게시판`). 배포하면 최근 글을 새 파서로 다시 읽는다.
- 가격 막대·추이·반응 표시의 계산은 `shared/insight.ts`에만 둔다(앱과 시안이 함께 쓴다). 기록 2건 이상이면 막대, 서로 다른 날 3일 이상이면 추이를 그리고, 모자라면 그리지 않는다. 조회 증가는 실제로 잰 시간과 함께 적고 1시간으로 환산하지 않는다.
- 조회·댓글 수는 읽을 때마다 `deal_stats`에 남기고 7일 뒤 지운다. 화면을 보는 동안 앱은 1분마다 `/v1/deals/latest`만 확인하고, 수집 시각이 바뀌었을 때만 목록을 다시 받는다. 새 딜은 "새 딜 N개"를 눌러야 목록에 들어간다.
- 딜을 누르면 판매처 주소(`buyUrl`)로 가고, 모르면 커뮤니티 글로 간다(`shared/insight.ts`의 `linkOf`). `buyUrl`·구매 수는 actor를 `includeDetails`로 돌렸을 때만 오고, 종료된 딜을 내리려면 `excludeEnded`를 꺼야 한다(종료 표시는 뽐뿌만 있다). 못 읽은 값(null)은 전에 알던 것을 남긴다(`worker/src/collect.ts`의 `addExtras`). 제목에 판매처가 없으면 `mallOfUrl`로 채운다.
- 빨강(`deal`)은 "평소보다 쌈"에만 쓴다.
- 강조색은 `colors.accent`(테마: 모노·블루·그린·퍼플·틸, `src/ui/theme.ts`)를 쓴다. 기본은 앱을 열 때마다 지난번과 다른 테마이고, 마이 → 설정에서 고정할 수 있다(SQLite `meta`의 `theme`, 시안은 localStorage). 테마에 빨강 계열을 넣지 않는다.
- 담기는 즐겨찾기다. 담은 상품은 기기에만 저장한다(앱은 SQLite `meta`의 `saved`, 시안은 localStorage).
- 판매처 이름은 `shared/mall.ts`에서 하나로 모은다. 필터 순서는 네이버쇼핑 · 쿠팡 · 토스쇼핑 다음 규모 순이고, 기본 정렬은 최신순이다.

## 배포

운영 환경: Firebase `dealpantry`, Worker https://dealpantry.xtico.workers.dev, D1 `dealpantry`.

- Worker: `npm run db:remote --prefix worker && npm run deploy --prefix worker`. 파서(`shared/`)를 고쳐도 다시 배포해야 한다.
- `npm run dev`는 `FIREBASE_PROJECT_ID`를 demo로 덮어쓴다. `wrangler.jsonc`에는 운영 값을 둔다.
- 앱의 운영 API 주소는 `.env.production`에 있다.
- iOS: `npx expo prebuild -p ios --clean` → `xcodebuild archive` → `xcodebuild -exportArchive` (팀 36JVW3WCRY, 자동 서명, `-allowProvisioningUpdates`). 올릴 때마다 `app.config.ts`의 `buildNumber`를 올린다.
- `ios/build`를 통째로 지우지 않는다. React Native가 만든 코드(`ios/build/generated`)가 들어 있어 빌드가 깨진다. 지웠다면 prebuild와 pod install을 다시 한다.
- iOS 헤더에 배경색을 주지 않는다. iOS 26에서 큰 제목이 가려진다.

## 웹 시안

`web/`은 앱 화면을 옮긴 시안이고 Worker가 https://dealpantry.xtico.workers.dev 에서 함께 보여준다. `npm run deploy --prefix worker`가 `worker/public/`을 새로 만들어 올린다. 앱 화면을 바꾸면 시안도 따로 맞춰야 한다.
- `web/privacy/`, `web/support/`는 App Store Connect에 등록한 개인정보처리방침·고객 지원 페이지다(앱 마이 탭에서도 연다). 주소를 바꾸지 않는다. 수집 항목이 바뀌면 이 페이지와 App Store Connect의 앱 개인정보를 함께 고친다.

## 스토어

- 앱스토어 이름 "딜팬트리 - 식품 핫딜, 최저가 모음", 한국에서만 무료 배포. 스크린샷 원본은 `docs/store/screenshots/` (6.9인치 촬영, 업로드는 `6.3/` 1206×2622).
