# CHECKIN 디자인

모든 화면은 종이 바탕 위에 모임 달의 배너와 글마다 고른 감정 색을 놓는다. 연도에서 달로, 달에서 글로 이동할 때 같은 색으로 달과 글을 알아볼 수 있게 한다.

토큰 값은 [`src/index.css`](src/index.css)의 `@theme static` 한 곳에 있다. 옛 기본 토큰(`primary`·`ink`·`surface-*`·`canvas` 등)은 에픽 [#222](https://github.com/Jiwook00/checkin/issues/222)에서 모두 지웠다. 색은 이 문서의 토큰으로만 쓰고, 옛 토큰 클래스와 Tailwind 기본 팔레트 색(`red-500`·`text-white`·`bg-black/5` 등)은 `npm run check:tokens`가 막는다(`npm run check`·CI가 돈다). `npm run dev:local`로 Vite를 시작한 뒤 [`/design-preview.html`](design-preview.html)에서 색과 글꼴을 확인한다.

## 종이와 글자

| 토큰                    | 값        | 쓰임                                       |
| ----------------------- | --------- | ------------------------------------------ |
| `--color-paper-bg`      | `#f5f0e6` | 기록 화면 바탕                             |
| `--color-paper-context` | `#ede6d8` | 달력, 모임 정보, 공통 질문이 있는 맥락 칸  |
| `--color-paper-menu`    | `#e3dac8` | 왼쪽 아이콘 메뉴 줄                        |
| `--color-paper-card`    | `#fbf8f2` | 카드와 읽기 바탕                           |
| `--color-paper-ink`     | `#241f1a` | 제목, 본문, 선택 메뉴 배경과 포커스 표시   |
| `--color-paper-soft`    | `#6f665a` | 글쓴이, 출처, 날짜 등 보조 정보            |
| `--color-paper-faint`   | `#a99f90` | 달력의 이전·다음 달 날짜 등 낮은 강조 표시 |
| `--color-paper-line`    | `#ddd3c2` | 메뉴 줄·맥락 칸 경계와 구분선              |
| `--color-paper-white`   | `#ffffff` | 달 배너와 선택 메뉴의 밝은 글자            |

## 의미 색

| 토큰              | 값        | 쓰임                                                       |
| ----------------- | --------- | ---------------------------------------------------------- |
| `--color-error`   | `#ef4444` | 오류 글자·선(`PaperNotice`·`PaperField`·`EmptyState`·삭제) |
| `--color-warning` | `#f59e0b` | 경고 칩(`Chip`)에 카드 종이를 섞어 쓴다                    |
| `--color-success` | `#10b981` | 성공 글자(디스코드 이벤트 동기화 결과)                     |

오류·경고·성공 말고 다른 용도로 쓰지 않는다. 흰색·검정이 필요하면 `--color-paper-white`와 `--color-paper-ink`를 쓰고, 반투명은 `bg-paper-ink/5`처럼 쓴다.

## 달과 감정

- `--color-month-1`부터 `--color-month-12`까지 모임 달에 대응한다. 각 달의 배너, 달력 모임 날, 연도 보기의 달 표시에서 같은 색을 쓴다.
- 글자색은 같은 번호의 `--color-month-N-ink`를 함께 쓴다. 7월은 `--color-paper-ink`이고, 나머지 달은 `--color-paper-white`다.
- `--color-emo-*`는 글의 감정 얼굴, 카드 바탕에 섞는 색, 연도 보기의 감정 점에 쓴다. 색상 선택기와 얼굴 SVG도 같은 토큰을 참조한다.
- 사진이 없는 멤버의 얼굴 바탕은 멤버 id로 정한 `--color-month-2·3·6·8·9`이고 글자색은 짝인 `--color-month-N-ink`다(`memberColorClass`).
- 카드 기본 바탕은 감정 색 15%를 카드 종이에 섞는다. 호버가 가능한 화면에서 마우스를 올리면 24%를 섞고, 읽고 있는 카드와 키보드 포커스는 먹색으로 표시한다.

## 체크아웃 무대

`/checkout/2026` 입장 화면과 시작 연출(#314)에서만 쓰는 어두운 바탕이다. 다른 화면에는 쓰지 않는다.

| 토큰                  | 값        | 쓰임                                 |
| --------------------- | --------- | ------------------------------------ |
| `--color-stage-bg`    | `#1b1714` | 무대 바탕. 글자는 `--color-paper-bg` |
| `--color-stage-line`  | `#3a332c` | 달력 고리 막대                       |
| `--color-stage-soft`  | `#c9bfae` | 보조 글자, 달력 고리                 |
| `--color-stage-stamp` | `#c4414f` | "CHECKED OUT" 도장                   |

## 글꼴

| 토큰                   | 글꼴                | 쓰임                                                     |
| ---------------------- | ------------------- | -------------------------------------------------------- |
| `--font-sans`          | Pretendard Variable | 앱 기본 글꼴                                             |
| `--font-paper-title`   | Pretendard Variable | 제목 700, 카드 제목·닉네임·버튼 600, 작은 메뉴·칩 500    |
| `--font-paper-ui`      | Pretendard Variable | 미리보기·맥락·안내 400, 달력 날짜·집계 숫자 500(고정 폭) |
| `--font-paper-reading` | Pretendard Variable | 회고 본문 400, 강조·소제목 700                           |
| `--font-paper-display` | Jua 400             | 배너·연도 보기의 큰 월 숫자와 데스크톱 메뉴 로고 `C`     |

한국어 본문은 낱말 단위로 줄을 바꾼다(`keep-all`). 읽기 본문은 데스크톱 17px, 폰 16px이며 줄 높이는 1.85, 최대 너비는 38em, 문단 간격은 1em이다. 본문 소제목 h2·h3은 각각 1.3em·1.15em에 줄 높이 1.4를 쓰고, 인용문은 기본 글자 모양과 왼쪽 선으로 표시한다. 코드는 시스템 고정폭 글꼴을 쓴다.

## 모서리 반경

| 토큰                    | 값    | 쓰임                    |
| ----------------------- | ----- | ----------------------- |
| `--radius-paper-day`    | 8px   | 달력 날짜               |
| `--radius-paper-field`  | 12px  | 입력칸(`PaperField`)    |
| `--radius-paper-menu`   | 14px  | 아이콘 메뉴 항목과 로고 |
| `--radius-paper-card`   | 16px  | 회고 카드               |
| `--radius-paper-reader` | 18px  | 읽기 패널               |
| `--radius-paper-banner` | 20px  | 달 배너                 |
| `--radius-paper-pill`   | 999px | 출처 칩, 버튼, 스위치   |

## 공통 부품

기록 밖 화면(일정·사진첩·업데이트·프로필·관리)도 `paper-bg` 바탕에 아래 부품을 쓴다. 파일은 [`src/components/paper/`](src/components/paper/)에 있다. 새 버튼·입력·모달을 직접 꾸미지 말고 이 부품을 쓴다.

| 부품          | 쓰는 법                                                                                     | 모양                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `PaperButton` | `variant`: `ink`(기본)·`line`·`onBanner`, `size`: `md`(기본)·`sm`. 나머지는 `<button>` 속성 | 알약. `ink`는 먹색 바탕·흰 글자, `line`은 카드 종이에 선, `onBanner`는 배너 글자색(`--on`) 18%. 비활성은 투명도 40%      |
| 링크 버튼     | `paperButtonClass(variant, size)`를 `<Link>`·`<a>`의 `className`에                          | `PaperButton`과 같다                                                                                                     |
| `PaperField`  | `label`·`hint`·`error`와 `as`: `input`(기본)·`textarea`·`select`. 나머지는 그 요소의 속성   | 라벨 14px 600 `paper-soft`, 칸은 카드 종이·`paper-line` 선·반경 12px, 포커스는 먹색 선. 오류는 빨간 선과 아래 한 줄      |
| `PaperSwitch` | `checked`·`onChange(next)`, 이름은 `label` 또는 보이는 글의 id를 `labelledBy`로             | `role="switch"`, 44×24. 켜짐 먹색, 꺼짐 `paper-line`                                                                     |
| `PaperDialog` | `open`·`onClose`·`title`·`children`. Esc·바깥 누르기·닫기 버튼이 모두 `onClose`를 부른다    | 네이티브 `<dialog>`. 데스크톱은 가운데 카드(최대 448px, 반경 18px), 폰은 아래에서 올라오는 시트. 닫히면 연 버튼에 포커스 |
| `PageHeader`  | `title`·`description`·`actions`                                                             | 제목 26px(폰 22px) 700, 설명 `paper-soft`. 버튼은 오른쪽, 좁으면 아래 줄                                                 |
| `PaperNotice` | `tone`: `info`(기본)·`error`, `title`, 이유·다음 행동은 `children`                          | 안내 칸, 반경 12px. `info`는 `paper-context`(`status`), `error`는 빨간 선·제목(`alert`)                                  |
| `EmptyState`  | `kind`: `loading`·`empty`·`error`, `title`·`description`·`action`                           | 카드 종이 칸 가운데 정렬. 로딩은 `role="status"`와 도는 원, 오류는 `role="alert"`와 빨간 제목                            |

- 불러오는 중·오류·빈 상태는 글자만 두지 않고 `EmptyState`로 쓴다(`/articles/:id`·`/vote`·로그인 확인 중 포함). 상단 오류 토스트(`authState.error`)와 조회 경고 배너는 `PaperNotice` `tone="error"`이고, 토스트는 화면 위에 고정해 띄우되 별도 그림자·반경(`shadow-lg`, 8px)을 만들지 않는다.
- 버튼은 한 화면에 `ink` 하나를 주 동작으로 두고 나머지는 `line`이다. 달 배너 위에서는 `onBanner`를 쓴다.
- 기록 밖 화면의 본문 폭은 `max-w-4xl`이다(`Layout`). 사진첩의 사진 벽은 본문 폭을 모두 쓴다.
- 사진첩 라이트박스는 `PaperDialog`의 `fullscreen`으로 열고, 먹색 전체 화면 위의 조작 버튼은 `onBanner`를 쓴다.
- 회고 본문의 글꼴·크기·줄 간격은 `paperReadingClass`(`src/components/paper/reading.ts`) 한 곳에 있다. 읽기 화면과 글 쓰기 에디터가 같은 클래스를 써서 글이 쓰는 모양 그대로 읽힌다. 에디터 전용 규칙(할 일 목록·빈 문단 안내)만 `.tiptap`(`index.css`)에 둔다.
- 글 쓰기 화면은 `paper-card` 종이 패널 안에 머리말("M월 모임에 올리는 N월 회고", 모임 달 색 점), 회차 `PaperField`, 공통 질문 `QuestionBubble`, 위에 붙는 알약 툴바를 둔다.
- 오류 빨강은 의미 색 `--color-error`를 쓴다.

## 화면에 적용할 때

- **배너**는 그달 배경색과 글자색을 짝으로 쓴다. 큰 월 숫자는 Jua, 제목은 Pretendard Variable 700으로 표시한다.
- **카드**는 글마다 고른 감정 색을 얼굴과 바탕에 쓴다. 작은 출처 칩은 카드 안에서 원문 링크로 표시한다.
- **메뉴 줄**은 탭을 바꿔도 같은 자리에 표시한다. 선택한 항목은 먹색 바탕과 밝은 글자로 표시한다. 달력과 질문은 기록의 달 화면에서 옆 맥락 칸에 둔다.
- **일정 배너**(`VoteBanner`)는 투표하는 달의 색을 쓰고, 투표한 사람의 얼굴을 `MonthBanner`처럼 아래쪽에 세운다. 수정·삭제는 ⋯ 메뉴에 둔다. 투표 달력 칸은 그달 색을 카드 종이에 12·24·36·48% 섞어 득표 단계 1~4를 나타내고(`data-level`), 내가 고른 칸은 그달 색 테두리, 열어 둔 칸은 그달 색으로 채운다. 요일 글자에는 빨강·파랑을 쓰지 않는다.
- **리마인더**(`/admin/reminders`)는 ①②③ 단계를 알약 버튼 줄로 보이고 현재 단계만 `ink`(`aria-current="step"`), 나머지는 `line`이다. 단계 안은 `paper-card` 종이 카드이고 상태·규칙 채점 표시는 종이 토큰 칩(`Chip`)이다. 검토 카드의 이름 옆 얼굴은 그 멤버의 가장 최근 글 얼굴이고, 글이 없으면 회색 얼굴이다.
- **댓글·반응**은 읽기 패널 안에서 본문과 같은 좌우 여백을 쓴다. 반응 칩은 `paper-white` 알약에 `paper-line` 선이고 내가 누른 칩은 먹색 선이다. 입력칸은 `PaperField`, 보내기는 `PaperButton`(`ink`, `sm`)이다. 반응 고르기 창(`emoji-picker-react`)은 색 변수(`--epr-*`)를 종이 토큰으로 덮는다. 이모지 피커 안쪽 글자 크기는 라이브러리 값이다.
- **업데이트**는 릴리스마다 `paper-card` 종이 카드(버전·날짜·본문)이고, 본문 링크는 먹색 밑줄이다. 불러오는 중·실패·빈 상태는 `EmptyState`다.
- **관리**(`/admin`)는 `PageHeader` "관리" 아래 `paper-card` 종이 카드 두 개(리마인더·공지, 데스크톱 2열·폰 1열)이고 카드 전체가 링크다. 하위 화면은 위에 "관리" 되돌아가기 링크를 둔다. 공지 화면은 `PaperField` 입력 카드 옆(폰은 아래)에 `paper-context` 바탕 "맥락 칸 미리보기"를 두고 기록 맥락 칸과 같은 부품(`AnnouncementCard`)으로 공지 카드를 그린다. 불러오는 중·실패는 `EmptyState`다.
- **확정된 일정**은 같은 배너가 "M월 D일 (요일) HH:MM · 확정"을 쓰고 그 시간을 고른 사람의 얼굴을 세운다(초록 확정 칩 없음). 배너 아래 종이 카드(`VoteResult`)에 올 수 있는 사람(못 오는 사람은 흐리게)과 다음 회차·수정·삭제, 관리자에게는 디스코드 이벤트 한 줄을 둔다. "현황 보기"(`TallyPopup`)는 `PaperDialog`이고 득표 많은 순으로 줄마다 날짜·시간·인원 막대·얼굴을 보인다. 최다 득표 줄은 그달 색 테두리다. 마감하기는 투표 중에만 있다.
- **투표 만들기·수정·삭제**(`PollAdmin`, 관리자)는 모두 `PaperDialog`다. 만들기는 한 창 안에서 1단계(온라인·오프라인 고르기)와 2단계(`PaperField` 입력, 범위·특정 날짜 전환, 주 버튼 "투표 열기")를 바꾸고, 투표가 없을 때의 빈 화면(`EmptyState`)과 확정 뒤 "다음 회차 일정 만들기"가 같은 창을 연다. 수정 창은 열릴 때마다 일정의 현재 값에서 시작하고, 삭제 확인 창은 취소(`ink`)가 주 동작이고 삭제는 `line`에 `--color-error` 글자다. 날짜 선택 칸에도 요일 빨강·파랑을 쓰지 않는다.
- **읽기**는 카드 종이 바탕 위에 Pretendard Variable 제목과 본문을 놓는다. 원문 링크와 읽기 안내에도 같은 글꼴을 쓴다.
