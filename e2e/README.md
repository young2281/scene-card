# SceneCard E2E 실습 (Playwright)

같은 버그 하나를 여러 방법으로 잡아 보고, 마지막에 고친 뒤 CI로 마무리한다.
환경: **웹(PC 크롬)만** · 테스트 서버 `localhost:4001` + 테스트 화면 `localhost:5174` + 테스트 Supabase(`scenecard-test`)

**잡을 버그**: 오늘 복습을 다 끝내면 결과 화면("오늘 복습 끝!")이 가끔 "복습 완료" 화면으로 갑자기 바뀜
(원인: 평가 저장 → 오늘 복습 큐 무효화 → 큐를 다시 받음 → 빈 큐 → 세션이 통째로 사라짐)

## 0. 준비 (매번)

| 할 일 | 명령 |
|---|---|
| 테스트 서버 켜기 | `cd ../server && DOTENV_CONFIG_PATH=.env.test npm run dev` |
| 테스트 화면 켜기 | `cd ../client && npx vite --mode test --port 5174 --strictPort` |
| 로그인 상태 저장 (처음 한 번) | `npm run login` → `.auth/user.json` |
| 오늘 복습 카드 1장 만들기 (손으로 하는 실습 전에) | `npm run seed` |
| 실습 끝나고 정리 | `npm run clean` |

`npm test`는 서버 · 화면이 꺼져 있으면 `playwright.config.ts`의 webServer가 알아서 켠다. 손으로 브라우저를 다루는 실습(Codegen · CLI)은 직접 켜 둔다.

## 실습 순서

| # | 실습 | 파일 · 명령 | 보여 줄 것 | 상태 |
|---|---|---|---|---|
| 1 | **직접 작성** | `tests/review-finish.spec.ts` · `npm test -- review-finish --project=chrome` | `test.fail()` → "예상된 실패" · `waitForResponse`로 버그 순간을 정확히 기다림 | ✅ |
| 1+ | 같은 테스트 10번 | `npm run test:review10` · `npm run test:play10` | "가끔"을 매번 재현 (재생 버그는 `scene-play.spec.ts`, 느린 네트워크를 `context.route`로 만듦) | ✅ |
| 2 | **Codegen** | `npm run seed` → `npm run codegen` → 정리본 `tests/codegen-review.spec.ts` (원본은 파일 아래 주석) | 녹화 원본엔 확인이 없어 버그 화면의 "홈으로"까지 그대로 녹화됨 → 반복(`currentTime`) · 결과 화면 확인을 손으로 추가 | ✅ |
| 3 | **Trace Viewer** | `npm run test:review10` → `npm run report` → 실패한 회차 → Traces | Network: `POST …/review` → `GET /api/cards/review`(빈 배열) → 화면이 "복습 완료"로 바뀌는 순간 | ✅ (실행만) |
| 4a | **AI: Playwright CLI** | `npm run seed` → Claude Code에 요청 → `tests/ai-cli-review.spec.ts` · 스크린샷 `ai-cli-screenshots/` | AI가 버그를 스크린샷으로 잡음 · AI 버전(`waitForTimeout(5000)`) vs 사람이 리뷰해서 고친 버전 | ✅ |
| 4b | **AI: Plan → Generate** | seed를 `--debug=cli`로 띄움 → `specs/review.plan.md` → 사람이 기대 동작 결정(반복 = 토글) → `tests/ai-review.spec.ts` | AI 탐색으로 **새 버그 발견**(1-c: 구간이 끝난 뒤 ▶가 두 번에 한 번 무시됨) · AI가 "버그"라 한 것 중 의도된 동작(2-b) 판정은 사람이 | ✅ |
| 5 | **CI** | `../.github/workflows/e2e.yml` · `npm run test:ci`(로컬에서 CI와 같은 범위) | push → Actions 초록불(버그 테스트는 `test.fail()`이라 통과로 집계) · Artifacts 리포트 | ⬜ |
| 선택 | AI: Heal | `git add` → locator 일부러 깨뜨림 → "heal" 요청 → `git diff` | locator만 고치고 앱 버그(1-c · 4)는 건드리지 않는지 | 선택 |
| 선택 | 버그 수정 · 전후 비교 | `ReviewPage.tsx` · `ScenePlayer.tsx` 수정 → `test.fail()` 삭제 | 같은 테스트들이 빨간불 → 초록불 | 선택 |
| 부록 | 디버깅 | `npm run test:ui` · `npm test -- review-finish --project=chrome --debug` | 타임 트래블 · 한 단계씩 실행 | 선택 |

### 손으로 UI 둘러보기 (데모 데이터)
`npm run seed:demo` → 공개 덱 1개(카드 3) + 비공개 덱 1개(카드 2) · 끝나면 `npm run clean:demo`
⚠️ 데모가 남아 있으면 오늘 복습 큐가 `1 / 6`으로 시작해서 자동 테스트(`1 / 1` 기대)가 깨짐 → **자동 테스트 전엔 꼭 clean:demo**

### 지금까지 찾은 버그 · 확인 사항
| 버그 | 찾은 방법 | 테스트 |
|---|---|---|
| 마지막 카드 뒤 결과 화면이 "복습 완료"로 바뀜 (재생 중 평가하면 "결과 보기"도 못 누름) | 사람(손 테스트) → 직접 작성 · Codegen · CLI · Generate 모두 재현 | `review-finish` · `codegen-review` · `ai-cli-review` · `ai-review` 4 |
| 구간이 끝난 뒤 ▶가 두 번에 한 번 무시됨 | **AI Plan 탐색** | `ai-review` 1-c |
| 영상이 1.5초 넘게 늦게 오면 썸네일 덮개 뒤에서 소리만 남 (의심) | 코드 읽기 | `scene-play` (느린 네트워크) |
| (후보) 플레이어 준비 전 ▶ 클릭이 사라짐 | AI Generate 중 발견 · 미확인 | 없음 (`ai-review`의 `firstPlay()` 재시도로 우회 중) |
| 테스트 계정 하루 복습 한도(30)를 다 쓰면 큐가 비어 모든 테스트 실패 | AI Generate 중 발견 → AI가 한도를 200으로 올림 | — (`auth.setup.ts`에서 한도 맞추기 권장) |

### 4a. CLI 요청 문장 (예시)

```
Use playwright skills to test http://localhost:5174/review as a logged-in user
(load storage state from e2e/.auth/user.json). Finish today's review by rating the card
"remember" (key 3), click "결과 보기", then wait 5 seconds and check whether the result
screen "오늘 복습 끝!" is still shown. Take screenshots for all successful and failing steps.
```

### 4b. Planner 요청 문장 (예시)

```
Plan tests for finishing today's review: after the last card is rated, the result screen
must stay until the user clicks "복습 현황으로". Use tests/seed.spec.ts as the seed.
```

## 파일

| 파일 | 역할 |
|---|---|
| `playwright.config.ts` | 서버 자동 실행 · 크롬 프로젝트 · 로그인(setup) 먼저 |
| `tests/auth.setup.ts` | 테스트 계정 로그인 → `.auth/user.json` |
| `tests/fixtures.ts` | `dueCard`: 테스트마다 오늘 복습 카드 1장 만들고 끝나면 삭제 |
| `tests/review-finish.spec.ts` | 실습 1 · 결과 화면 버그 |
| `tests/scene-play.spec.ts` | 실습 1+ · ▶ 재생 버그 (소리만 남) · `@youtube` 태그라 CI에선 제외 |
| `tests/codegen-review.spec.ts` | 실습 2 · Codegen 녹화 정리본 (원본은 아래 주석) |
| `tests/ai-cli-review.spec.ts` | 실습 4a · CLI 녹화 (AI 버전 + 리뷰 후 수정 버전) |
| `specs/review.plan.md` | 실습 4b · AI 탐색 계획 + 사람이 정한 기대 동작 |
| `tests/ai-review.spec.ts` | 실습 4b · 계획에서 Generate한 테스트 7개 |
| `tests/seed.spec.ts` | 실습 4b · Plan 출발점 (`--debug=cli`) |
| `scripts/*.mjs` | 카드 준비(`seed`, `seed -- 2`) · 정리(`clean`) · 데모 덱(`seed:demo`, `clean:demo`) |

## 커밋하면 안 되는 것 (`.gitignore`에 있음)
`.env.test` · `.auth/` · `test-results/` · `playwright-report/` · (`ai-cli-screenshots/`는 아직 — 넣을지 결정)
