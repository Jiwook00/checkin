# Claude에 체크인 연결하기

체크인 멤버는 Claude에서 내 글의 최근 댓글과 열린 일정 투표를 볼 수 있어요.

## 연결 방법

1. Claude 웹에서 **설정 → 커넥터 → 커스텀 커넥터 추가**로 이동해요.
2. 이름에 `체크인`, 원격 MCP 서버 URL에 아래 주소를 붙여넣고 추가해요.

   ```text
   https://kwipabophlxkaibkclut.supabase.co/functions/v1/checkin-mcp
   ```

3. 커넥터 목록에서 **연결**을 누르고 평소 체크인에서 쓰는 Google 계정으로 로그인해요. 동의 화면에서 허용하면 연결이 끝나요.
4. Claude 채팅에서 체크인 커넥터를 켜고 “내 회고에 달린 댓글을 보여줘”라고 물어봐요.

팀이나 조직 계정에서 추가 메뉴가 보이지 않으면 조직 소유자가 먼저 커넥터를 추가해야 할 수 있어요. [Claude 커스텀 커넥터 도움말](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

## 위젯 요청문 예시

> 체크인 커넥터로 내 회고에 다른 멤버가 달아 준 최신 댓글 5개를 보여주는 위젯을 만들어줘. 글 제목, 댓글 작성자, 짧은 미리보기를 보여주고 누르면 체크인에서 그 댓글을 열어줘.

> 체크인에 열린 일정 투표가 있으면 투표 제목과 마감일, 날짜별 득표 수, 내가 이미 응답했는지를 위젯에 보여줘. 누르면 체크인 투표 화면을 열어줘. 열린 투표가 없으면 “진행 중인 일정 투표가 없어요”라고 보여줘.

날짜별 득표는 한 사람이 같은 날짜에 여러 시간을 골라도 한 표로 세어요. 위젯에서 투표 링크를 누르면 체크인에서 투표할 수 있어요.

## 연결부터 조회까지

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
