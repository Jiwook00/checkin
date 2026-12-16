# AGENTS.md

> 코드는 대부분 AI가 쓴다. 사람이 모든 줄을 읽는 대신 테스트와 자동 검사가 먼저 확인하고, 사람은 합격 기준·화면·결정 기록을 본다.

This file provides guidance to AI coding agents (Claude Code, Codex, etc.) when working with this repository. It is the single source of instructions — `CLAUDE.md` only imports it, so edit this file.

## Commands

```bash
npm run dev       # Start development server (Vite) — .env의 운영 Supabase에 붙는다
npm run dev:local # 로컬 Supabase(`supabase start`)에 붙는 개발 서버. 로그인 화면에 시드 계정 버튼이 뜬다
npm run build     # TypeScript check + Vite production build
npm run lint      # ESLint
npm run preview   # Preview production build locally
npm test          # Vitest (src/**/*.test.ts, *.test.tsx)
npm run test:functions # Edge Function: deno lint → deno check → deno test (Deno 2 필요)
npm run test:e2e  # Playwright, 로컬 Supabase 필요 (1280·390px)
npm run check     # 포맷 → 린트 → 타입 → 시크릿 → 디자인 토큰 → Vitest → 함수 → 브라우저. PR CI가 같은 검사를 돈다 (커밋 전 훅은 시크릿·포맷·린트)
```

#148 브라우저 검사를 처음 돌릴 때는 로컬 시드 DB(`supabase start`)와 Chromium(`npx playwright install chromium`)을 준비한다. Playwright가 `dev:local`을 직접 실행한다. HTML 리포트는 `playwright-report/`, 단계별 스크린샷은 `test-results/`에 남는다.

DB 변경 시 로컬 Supabase에서 `supabase test db`(`npm run test:db`)를 실행한다. PR CI의 `db-permissions`가 같은 검사를 시드 없이 실행한다.

테스트 도구는 에픽 #138에서 차례로 들어온다: DB(pgTAP) → 프론트(Vitest) → Edge Function(`deno test`) → 브라우저(Playwright). 들어온 도구는 `npm run check`와 CI에 붙인다.

For Supabase Edge Functions (Deno runtime in `supabase/functions/`):

- 린트는 ESLint가 아니라 `deno lint`가 본다. 테스트는 함수 옆 `*.test.ts`이고, 외부 호출은 `_shared/testing.ts`의 가짜 `fetch`로 받는다 (네트워크 권한 없이 돈다)
- `deno.lock`을 만들거나 커밋하지 않는다(`--no-lock`). 함수 폴더에 남은 lockfile은 배포를 막는다

```bash
supabase functions serve parse-content  # Local function dev
supabase functions deploy parse-content # Deploy
```

## Architecture

**Frontend** (`src/`)

- `src/App.tsx` — Root component, routing setup
- `src/components/` — React components (PascalCase filenames)
- `src/lib/supabase.ts` — Supabase client singleton
- `src/types/index.ts` — Shared TypeScript types

**Backend** (`supabase/`)

- `supabase/functions/parse-content/` — Edge Function (Deno) for parsing Notion/blog URLs into markdown
- `supabase/functions/generate-reminders/`, `suggest-questions/` — 관리자 전용 리마인더 초안 생성·공통 질문 제안 (ADR 0007)
- `supabase/functions/discord-notify/` — DB 이벤트를 디스코드 채널로 보낸다 (ADR 0010). 웹훅 URL은 함수 시크릿에만 있고, DB는 `checkin_notify_discord()`로 부른다. 확정한 일정의 서버 이벤트도 여기서 동기화한다 (ADR 0013, `event.ts`)
- `supabase/functions/discord-interactions/` — 디스코드 봇 HTTP Interactions 진입점 (ADR 0011). JWT 검증 없이 Ed25519 서명이 유일한 관문이라 `--no-verify-jwt`로 배포한다. 슬래시 커맨드(type 2)는 `data.name`으로 `commands/`의 핸들러에 분기한다 (`/기여`, ADR 0015, `/회고시작` #217 — 회고 음성 채널 채팅에서 관리자가 그날 발표 순서·링크를 공개로 올린다). 커맨드를 추가·변경하면 `scripts/discord-register-commands.ts`를 다시 돌려 길드에 등록한다
- `supabase/functions/_shared/reminder/` — 리마인더 생성 코어. 평가 하네스(`scripts/eval/`)와 Edge Function이 함께 import한다. 프롬프트·요청 객체를 바꾸면 하네스 호출 캐시와 평가 기준선이 끊긴다
- `supabase/migrations/` — SQL migration files
- `scripts/year-review/` — 연말 결산 "체크아웃" 초안 만들기(`build.ts`, 운영 DB 읽기 + 글마다 AI 뽑기 → `local/checkout-<연도>/draft.json`)와 올리기(`upload.ts`, owner 확인 뒤). 결과는 `checkin_year_reviews`에 있고 모양은 `src/lib/year-review.ts` (#309)

**Database** (Supabase)

- 모든 테이블은 `checkin_` 프리픽스를 사용 (예: `checkin_retrospectives`, `checkin_members`)
- `checkin_members` — 앱 유저 프로필, `auth.users`와 1:1 대응, 첫 로그인 시 upsert
- `checkin_allowed_members` — 접근 제어용 이메일 화이트리스트

**Auth**

- Supabase Google OAuth 사용
- 로그인 흐름: Google OAuth → `checkin_allowed_members` 화이트리스트 확인 → `checkin_members` upsert
- 유저 관리는 `auth.users`가 아닌 `checkin_members`에서 수행
- 관리자: `checkin_members.is_admin` + SQL 함수 `is_checkin_admin()`. 앱·RLS·Edge Function이 같은 값을 본다. 앱에서 `is_admin`을 바꾸는 것은 트리거가 막는다 (`/admin/reminders`)

**Deployment**: Backend → Supabase. Frontend → Vercel이며 **릴리즈 PR을 병합할 때만** 운영에 배포된다 (GitHub Actions `deploy.yml`이 Vercel CLI로 배포, ADR 0016). Vercel git 자동 배포와 프리뷰는 꺼져 있다

## Design System

UI 작업 시 [`DESIGN.md`](DESIGN.md)를 참고한다. 컬러 토큰, 타이포그래피 스케일, 스페이싱, 반경, 컴포넌트 상태가 정의되어 있다.

- 컬러는 반드시 종이 토큰 이름(`paper-ink`, `paper-card`, `month-N`, `emo-*` 등)으로 사용 — 하드코딩 금지. 옛 기본 토큰(`bg-canvas`·`text-ink`·`text-muted`·`bg-primary` 등)과 Tailwind 기본 팔레트 색(`red-500`·`text-white`·`bg-black/5` 등)은 `npm run check:tokens`가 막는다
- 실물 프리뷰는 [`design-preview.html`](design-preview.html)에서 확인

## Code Style

- **Prettier**: double quotes, semicolons required (see [.prettierrc](.prettierrc))
- **TypeScript**: strict mode enabled
- **Tailwind CSS v4** for styling — use utility classes, avoid inline styles
- Component files: PascalCase (`RecordCard.tsx`)
- Utility/lib files: camelCase or kebab-case (`url-utils.ts`)

## 작업 순서와 테스트

1. **합격 기준을 먼저** — [`docs/acceptance.md`](docs/acceptance.md)나 이슈의 "합격 기준" 칸에서 이번 작업의 ID를 찾는다. 없으면 "무엇이 통과해야 끝인가"를 먼저 적고 확인받는다
2. **실패하는 테스트를 먼저** — 테스트를 쓰고 실패하는 것을 확인한다. 처음부터 통과하는 테스트는 아무것도 지키지 않는다. 실패를 확인한 테스트 이름은 PR의 "구현 전에 실패한 테스트" 칸에 적는다
3. 구현한다
4. `npm run check`가 통과해야 커밋한다. 커밋 전 훅을 건너뛰지 않는다 (`--no-verify` 금지)

테스트를 쓰지 않아도 되는 변경: 문구, 스타일, 문서만 바꾸는 변경. 이런 변경에 의미 없는 테스트를 지어내지 않는다. 그 영역의 테스트 도구가 아직 없으면 합격 기준과 손으로 확인한 방법을 PR에 적는다.

- 테스트 이름에 합격 기준 ID를 붙인다 (예: `R3 멤버가 아니면 회고를 읽을 수 없다`)
- 테스트를 지우거나 `skip`하거나 기대값을 느슨하게 바꿔 통과시키지 않는다. 기준을 바꿔야 하면 별도 PR로 올리고 이유를 적는다
- 버그를 고칠 때는 그 버그를 재현하는 테스트부터 쓴다
- 새 기능의 기준은 이슈의 "합격 기준" 칸에서 정하고, 병합할 때 `docs/acceptance.md`로 옮긴다

## PR

- PR 본문은 [PR 템플릿](.github/PULL_REQUEST_TEMPLATE.md)을 채운다 (`pr-new`)
- 리뷰할 변경은 400줄 안팎으로 한다. 테스트, 잠금 파일, 순수 이동은 세지 않는다. 넘으면 나눈다
- 위치 이동·이름 바꾸기와 내용 수정은 다른 PR로 올린다
- 화면이 바뀌면 1280px·390px 스크린샷을 붙인다

## Commit Convention

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: 새로운 기능
fix: 버그 수정
chore: 빌드, 설정, 패키지 변경
docs: 문서 수정
refactor: 리팩토링
```

Breaking changes use `!` suffix (e.g., `feat!: ...`). Versioning is managed by `release-please` — do not manually edit `CHANGELOG.md` or bump version in `package.json`.

릴리즈 PR을 병합하면 GitHub 릴리스 노트를 [`docs/release-notes.md`](docs/release-notes.md)대로 다시 쓴다.

## 도구별 커맨드·스킬

Claude Code는 슬래시 커맨드(`.claude/commands/`, `.claude/skills/`)로, Codex는 스킬(`.agents/skills/`)로 호출한다. 이 문서의 다른 곳에서는 접두사 없이 이름만 쓴다.

| Claude Code           | Codex                                | 설명                                              |
| --------------------- | ------------------------------------ | ------------------------------------------------- |
| `/issue-start <번호>` | `$source-command-issue-start <번호>` | 이슈 정보 로드 + 브랜치 생성                      |
| `/issue-new`          | `$source-command-issue-new`          | 이슈 템플릿(합격 기준 포함)으로 새 이슈 생성      |
| `/checkpoint-init`    | `$source-command-checkpoint-init`    | 작업 계획 → `local/progress-issue-N.md` 생성      |
| `/checkpoint-update`  | `$source-command-checkpoint-update`  | 커밋 완료 후 progress 파일 업데이트               |
| `/commit`             | `$source-command-commit`             | 이슈 참조(`Closes #X`) 포함 커밋 가이드           |
| `/pr-new`             | `$source-command-pr-new`             | PR 템플릿을 채워 PR 생성                          |
| `/design-preview`     | `$source-command-design-preview`     | UI 변경 전 다양한 스타일 프리뷰를 `/dev/*`에 생성 |
| `/galpi-reminder`     | `$galpi-reminder`                    | 회고 리마인더 톤과 체크리스트 확인                |

## Data Flow

**새 컴포넌트를 만들기 전에 반드시 `App.tsx`를 먼저 확인하라.**

- `App.tsx`는 전역 데이터의 유일한 fetch 지점 — `activePoll`, `authState`, `articles` 등
- 이미 App에서 fetch한 데이터는 **props로 전달**받는다. 컴포넌트 안에서 중복 fetch 금지
- 컴포넌트 내부 fetch는 그 컴포넌트 route에서만 필요한 데이터(예: 해당 페이지의 responses)에 한정

**상태(state) 설계 원칙**

- 파생 가능한 값은 state로 만들지 말고 렌더 타임에 계산 (`useMemo` 또는 인라인)
- 하나의 사용자 액션이 여러 `setState`를 동시에 호출해야 한다면 `useReducer` 고려
- 새 Supabase 읽기 함수를 `lib/`에 추가하면 둘러보기(`IS_DEMO`)용 예시 데이터 읽기도 첫 줄에 넣는다. 빠뜨려도 차단 클라이언트가 요청을 막지만 둘러보기 화면에는 오류가 뜬다 (ADR 0017, `e2e/demo.spec.ts`가 잡는다)
- 공유 타입/상수는 `src/types/index.ts` 또는 해당 lib 파일에 단일 정의 — 컴포넌트 파일 내 중복 선언 금지

## 일정 투표 시스템 (VotePage)

**관련 파일**: `src/components/VotePage.tsx`, `src/lib/vote.ts`, `src/lib/vote-tally.ts`, `src/types/index.ts`
**전체 플로우 다이어그램**: [`docs/vote-flow.md`](docs/vote-flow.md)

### selected_dates 구조 — 주의

`VoteResponse.selected_dates: { date: string, hours: number[] }[]`

- `date`: 연·월·일을 포함한 `YYYY-MM-DD` 문자열. 예전 숫자 응답은 해당 일이 처음 나오는 후보 날짜로 읽는다.
- `hours`: 선택한 시(hour) 배열. 평일은 고정 1개, 주말은 복수 가능

### 집계 단위

캘린더 칸과 득표 현황은 세는 단위가 달라 숫자가 다를 수 있다. 규칙은 [`docs/acceptance.md`](docs/acceptance.md#v-프론트-로직) V 항목이고, [`src/lib/vote-tally.test.tsx`](src/lib/vote-tally.test.tsx)가 지킨다.

시간 그리드 날(주말, 오프라인은 모든 날)의 캘린더 숫자는 "그날 한 시간이라도 고른 사람 수"(중복 없이)다.

### 데이터 흐름

- `App.tsx`가 `activePoll` fetch → props로 VotePage에 전달
- `responses`, `totalMembers`는 VotePage 내부에서 직접 fetch

## Key Constraints

- **Member-only app** — do not remove or weaken auth guards
- **Supabase Edge Functions use Deno**, not Node.js — imports use URL syntax (`https://deno.land/...`), not npm packages
  - MCP SDK처럼 URL 배포본이 없는 의존성은 예외로 버전을 고정한 `npm:` 지정자를 쓴다 ([ADR 0018](docs/madr/0018-remote-mcp.md)).
- Do not add `console.log` statements to production code
- UI language is **Korean** — keep user-facing strings in Korean
- **UI 대규모 변경 시** (새 페이지, 레이아웃 교체 등) `design-preview`([도구별 커맨드·스킬](#도구별-커맨드스킬))로 실물 프리뷰 먼저 생성 후 확정
- **운영 반영은 메인테이너만** — 사용자가 저장소 오너(`Jiwook00`)가 아니면 운영 DB 마이그레이션 적용(`supabase db push`, Supabase MCP `apply_migration`), Edge Function 배포, 시크릿 등록을 하지 않는다. 파일만 만들고 PR 본문에 "운영 반영 필요"를 적는다 ([CONTRIBUTING](.github/CONTRIBUTING.md#메인테이너만-하는-일))
- **main은 언제든 릴리즈할 수 있어야 한다** (ADR 0016) — 미완성 UI는 `/dev/*`에 두고 라우트·메뉴 연결은 기능을 끝내는 PR에서 한다. 마이그레이션은 추가형(하위 호환)으로 쓴다. 운영 반영(마이그레이션·함수 배포)은 릴리즈 PR 병합 직전에 한다. 급한 수정은 "고친 PR 병합 → 릴리즈 PR 병합"이고, 비상이면 `deploy.yml`을 수동 실행한다 (`ref`에 릴리즈 태그 등)
- **DB·앱 테스트는 로컬 Supabase에서** — `supabase start` → `npm run dev:local`. 마이그레이션을 추가하면 `supabase db reset`으로 처음부터 적용되는지 확인한다. 가짜 데이터는 `supabase/seed.sql`(실제 멤버 데이터 금지). `npm run dev`는 운영 DB에 붙어서 글·댓글·투표가 실제 멤버에게 보이고 디스코드 알림이 나간다
- **마이그레이션 파일 버전 = 운영 버전** — Supabase MCP `apply_migration`은 파일 이름의 타임스탬프가 아니라 적용한 시각으로 버전을 기록한다. MCP로 적용했다면 `list_migrations`로 운영 버전을 확인하고 파일 이름 앞부분을 그 값으로 바꾼다. 안 맞으면 `supabase db push`가 이미 적용한 마이그레이션을 다시 적용하려 한다
- 로컬 전용 로그인(`src/lib/local-dev.ts`)은 `import.meta.env.DEV`이고 URL이 로컬일 때만 켜진다. 이 조건을 넓히지 않는다
