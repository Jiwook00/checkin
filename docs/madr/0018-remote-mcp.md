# 0018 - 원격 MCP는 사용자 JWT로 읽는다

- 상태: 승인됨
- 날짜: 2026-12-16
- 관련 이슈: #336 (에픽 #334)
- 관련 합격 기준: #336의 Edge Function·DB 테스트 및 수동 연결

## 컨텍스트

Claude 위젯이 멤버마다 받은 댓글과 열린 투표를 보여주려면 OAuth로 연결할 수 있는 원격 MCP와 읽기 전용 도구가 필요하다.

## 결정

- Edge Function에서 URL 배포본이 없는 MCP SDK 등은 버전을 고정한 `npm:` import를 허용한다. 기존 URL import 규칙은 다른 의존성에 적용한다.
- 게이트웨이의 JWT 검증을 끈다. 함수가 공개 protected resource metadata와 OAuth에 맞는 401을 제공하고, Supabase Auth의 사용자 조회로 모든 MCP 요청의 토큰을 검증한다.
- 도구마다 같은 사용자 토큰을 붙인 Supabase 클라이언트로 읽는다. 댓글의 글 소유자는 DB 함수가 `auth.uid()`로 구한다. 투표 집계도 DB에서 실행하고 두 DB 함수 모두 `SECURITY INVOKER`로 기존 RLS를 적용한다.
- Streamable HTTP 요청마다 서버를 생성한다. 읽기 전용 도구 두 개는 세션이나 서버 발신 알림이 필요 없다.

## 대안

- MCP 메시지와 전송을 직접 구현하면 npm 의존성은 줄지만 프로토콜 버전과 입력 검증을 관리해야 한다.
- 게이트웨이에서 검증하면 인증 실패의 `WWW-Authenticate` 헤더를 함수가 만들 수 없다.

## 결과

함수는 운영에서 프로젝트의 Supabase 주소와 공개 anon 키를 사용한다. [멤버 연결 안내](../mcp-connector.md)에 URL과 흐름을 기록한다.
