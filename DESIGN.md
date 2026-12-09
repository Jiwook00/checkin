# CHECKIN 기록 디자인

기록 화면은 종이 바탕 위에 모임 달의 배너와 글마다 고른 감정 색을 놓는다. 연도에서 달로, 달에서 글로 이동할 때 같은 색으로 달과 글을 알아볼 수 있게 한다.

토큰 값은 [`src/index.css`](src/index.css)의 `@theme static`에 있다. `npm run dev:local`로 Vite를 시작한 뒤 [`/design-preview.html`](design-preview.html)에서 색과 글꼴을 확인한다.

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

## 달과 감정

- `--color-month-1`부터 `--color-month-12`까지 모임 달에 대응한다. 각 달의 배너, 달력 모임 날, 연도 보기의 달 표시에서 같은 색을 쓴다.
- 글자색은 같은 번호의 `--color-month-N-ink`를 함께 쓴다. 7월은 `--color-paper-ink`이고, 나머지 달은 `--color-paper-white`다.
- `--color-emo-*`는 글의 감정 얼굴, 카드 바탕에 섞는 색, 연도 보기의 감정 점에 쓴다. 색상 선택기와 얼굴 SVG도 같은 토큰을 참조한다.
- 카드 기본 바탕은 감정 색 15%를 카드 종이에 섞는다. 호버가 가능한 화면에서 마우스를 올리면 24%를 섞고, 읽고 있는 카드와 키보드 포커스는 먹색으로 표시한다.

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

| 토큰                    | 값    | 쓰임                     |
| ----------------------- | ----- | ------------------------ |
| `--radius-paper-day`    | 8px   | 달력 날짜                |
| `--radius-paper-menu`   | 14px  | 아이콘 메뉴 항목과 로고  |
| `--radius-paper-card`   | 16px  | 회고 카드                |
| `--radius-paper-reader` | 18px  | 읽기 패널                |
| `--radius-paper-banner` | 20px  | 달 배너                  |
| `--radius-paper-pill`   | 999px | 출처 칩과 배너·읽기 버튼 |

## 화면에 적용할 때

- **배너**는 그달 배경색과 글자색을 짝으로 쓴다. 큰 월 숫자는 Jua, 제목은 Pretendard Variable 700으로 표시한다.
- **카드**는 글마다 고른 감정 색을 얼굴과 바탕에 쓴다. 작은 출처 칩은 카드 안에서 원문 링크로 표시한다.
- **메뉴 줄**은 탭을 바꿔도 같은 자리에 표시한다. 선택한 항목은 먹색 바탕과 밝은 글자로 표시한다. 달력과 질문은 기록의 달 화면에서 옆 맥락 칸에 둔다.
- **읽기**는 카드 종이 바탕 위에 Pretendard Variable 제목과 본문을 놓는다. 원문 링크와 읽기 안내에도 같은 글꼴을 쓴다.

## 기본 토큰

`src/index.css`의 첫 번째 `@theme`에 있는 `--color-primary`, `--color-ink`, `--color-surface-*` 등은 기록 밖의 일정·프로필·로그인·관리자 화면이 쓴다. 아무 화면도 쓰지 않는 토큰은 정리 이슈 [#180](https://github.com/Jiwook00/checkin/issues/180)에서 지웠다(`--color-surface-dark`, `--color-surface-dark-elevated`).
