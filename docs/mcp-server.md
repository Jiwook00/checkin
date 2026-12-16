# Checkin MCP 서버

Claude 데스크탑 앱 또는 Claude Code에서 회고 데이터를 자연어로 조회할 수 있는 MCP 서버입니다.

이 로컬 서버는 관리자 전용입니다. 멤버는 [체크인 원격 커넥터](mcp-connector.md)를 사용하세요.

## 사전 준비

MCP 서버를 처음 사용하거나 코드를 수정한 경우 빌드가 필요합니다.

```bash
cd mcp
npm install
npm run build
```

빌드 결과물은 `mcp/dist/index.js`에 생성됩니다.

## 설정 방법

### Claude Code에 요청하기 (가장 쉬운 방법)

이 프로젝트가 열려 있는 Claude Code 세션에서 아래와 같이 말하면 자동으로 설정해줍니다.

```
checkin MCP 서버를 Claude 데스크탑 앱에서도 사용할 수 있도록 설정해줘
```

Claude Code가 `claude_desktop_config.json`을 직접 수정해주며, 재시작 안내까지 해줍니다.

---

### 직접 설정하기

#### Claude 데스크탑 앱

`~/Library/Application Support/Claude/claude_desktop_config.json`의 `mcpServers`에 아래 내용을 추가합니다.

```json
{
  "mcpServers": {
    "checkin": {
      "command": "node",
      "args": ["/절대경로/checkin/mcp/dist/index.js"],
      "env": {
        "SUPABASE_URL": "https://kwipabophlxkaibkclut.supabase.co",
        "SUPABASE_SERVICE_ROLE_KEY": "<service_role_key>"
      }
    }
  }
}
```

`/절대경로/checkin`은 이 저장소를 클론한 경로로 변경하세요. (예: `/Users/yourname/projects/checkin`)  
`SUPABASE_SERVICE_ROLE_KEY`는 팀 채널에서 공유된 값을 사용하세요.

설정 후 Claude 데스크탑 앱을 완전히 재시작하면 적용됩니다.

#### Claude Code (CLI)

프로젝트 루트의 `.mcp.json`에 이미 설정이 포함되어 있습니다. Claude Code를 실행하면 자동으로 로드됩니다.

## 사용 가능한 툴

| 툴                           | 설명                       | 주요 파라미터                            |
| ---------------------------- | -------------------------- | ---------------------------------------- |
| `list_sessions`              | 전체 세션 목록 조회        | `year` (선택)                            |
| `get_session_retrospectives` | 특정 세션의 모든 회고 조회 | `session` (예: `"2026-04"`)              |
| `get_member_retrospectives`  | 특정 멤버의 회고 조회      | `nickname`, `session_from`, `session_to` |
| `search_retrospectives`      | 제목·내용 전문 검색        | `query`                                  |

## 사용 예시

Claude에게 자연어로 질문하면 됩니다.

```
지난달 대니 회고 보여줘
2026-03 세션에 참여한 멤버 목록 알려줘
"커피"가 언급된 회고 찾아줘
아이리스의 올해 회고 전부 가져와줘
```

## 원격 커넥터 도구와 권한 근거

멤버용 원격 커넥터(`supabase/functions/checkin-mcp/tools/`)가 내놓는 도구예요. 도구마다 파일 하나이고 `tools/index.ts` 목록에 등록돼요. 모든 도구는 서비스 롤 키 없이 호출한 멤버의 JWT와 기존 RLS로만 읽고 쓴다 ([ADR 0018](madr/0018-remote-mcp.md), 쓰기는 [ADR 0019](madr/0019-remote-mcp-writes.md)).

| 도구                        | 하는 일                                             | 입력                                                     | 종류 | 권한 근거                                                                                    |
| --------------------------- | --------------------------------------------------- | -------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------- |
| `list_comments_on_my_posts` | 내 글에 달린 최근 댓글                              | `limit`                                                  | 읽기 | DB 함수 `checkin_mcp_comments`, 호출자 ID 기준                                               |
| `get_open_poll`             | 열린 투표, 날짜별 득표, 내 응답 여부                | 없음                                                     | 읽기 | DB 함수 `checkin_mcp_open_poll`                                                              |
| `get_schedule_status`       | 다음 모임 상태(confirmed·voting·closed·none)와 공지 | 없음                                                     | 읽기 | DB 함수 `checkin_mcp_schedule_status`                                                        |
| `list_my_posts`             | 내 회고를 회차 순으로(본문 포함 기본)               | `session_from`, `session_to`, `include_body`             | 읽기 | `checkin_retrospectives` 직접 조회, RLS와 작성자 조건                                        |
| `get_post`                  | 글 ID로 글 하나의 전체 본문                         | `post_id`                                                | 읽기 | `checkin_retrospectives` 직접 조회, 화이트리스트 RLS                                         |
| `search_posts`              | 멤버·회차·키워드로 글 검색                          | `member`, `session_from`, `session_to`, `query`, `limit` | 읽기 | DB 함수 `checkin_mcp_search_posts`                                                           |
| `list_common_questions`     | 회차별 공통 질문 목록                               | `session_from`, `session_to`                             | 읽기 | `checkin_session_questions` 직접 조회, RLS                                                   |
| `get_common_question`       | 한 회차의 공통 질문과 글 본문                       | `session`, `member`                                      | 읽기 | `checkin_session_questions`·`checkin_retrospectives` 직접 조회, RLS                          |
| `get_session_board`         | 회차별 글·발표 순서·미작성 멤버                     | `session`                                                | 읽기 | DB 함수 `checkin_mcp_get_session_board`                                                      |
| `get_my_activity`           | 연도별 내 활동 요약                                 | `year`                                                   | 읽기 | DB 함수 `checkin_mcp_get_my_activity`                                                        |
| `submit_vote`               | 열린 투표에 내 응답 저장                            | `poll_id`, `cannot_attend`, `selections`                 | 쓰기 | `SECURITY INVOKER` 함수 `checkin_mcp_submit_vote`가 후보 날짜·시간·열린 투표를 검증하고 저장 |

- 읽기 도구는 `readOnlyHint: true`다. `submit_vote`만 쓰기이고(`readOnlyHint: false`, 이전 응답을 통째로 바꾸므로 `destructiveHint: true`) Claude가 사용자 확인을 묻는다.
- 위젯 요청문(prompts)은 `prompts.ts`가 기준이고 [멤버 안내](mcp-connector.md#6-아이폰-위젯-만들기)에 같은 내용을 옮겨 둔다.

## 원격 커넥터 연결 흐름

멤버용 원격 커넥터(`checkin-mcp`, Supabase Edge Function)가 연결부터 조회까지 거치는 순서예요. 멤버 연결 방법은 [체크인 원격 커넥터](mcp-connector.md)에 있어요.

```mermaid
sequenceDiagram
    participant C as Claude
    participant M as checkin-mcp
    participant A as Supabase Auth
    participant D as Supabase DB
    C->>M: 연결 요청
    M-->>C: 401 및 보호 리소스 메타데이터 주소
    C->>M: 공개 메타데이터 조회
    M-->>C: Supabase Auth 주소
    C->>A: 체크인 Google 로그인 및 동의
    A-->>C: 사용자 액세스 토큰
    C->>M: 사용자 토큰과 도구 호출
    M->>A: 토큰 검증
    M->>D: 같은 JWT로 읽기 함수 호출
    D->>D: 호출자 ID와 화이트리스트 RLS 적용
    D-->>M: 댓글 목록 또는 투표 집계
    M-->>C: 결과와 체크인 링크
```
