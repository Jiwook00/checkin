# 0019 - 원격 MCP 쓰기는 DB 함수가 검증한다

- 상태: 승인됨
- 날짜: 2026-12-16
- 관련 이슈: #348 (에픽 #341)
- 관련 합격 기준: #348의 Edge Function·DB 테스트
- 관련 ADR: 0018 (읽기 전용 결정을 쓰기로 넓힌다)

## 컨텍스트

[0018](0018-remote-mcp.md)은 원격 MCP를 멤버 JWT로 읽는 도구로만 정했다. 2단계에서 채팅·위젯에서 바로 일정 투표에 응답하는 `submit_vote`가 필요해졌다.
투표 응답 내용(후보 날짜, 고를 수 있는 시간, 온라인 평일 고정 시각)은 지금 앱(`upsertVoteResponse`)만 검증한다. DB 정책은 "본인 응답만 insert/update"라서 MCP가 테이블에 바로 쓰면 후보에 없는 날짜나 범위 밖 시간도 들어간다.

## 결정

- 원격 MCP의 쓰기는 `SECURITY INVOKER` DB 함수 하나가 검증과 저장을 함께 한다. 첫 함수는 `checkin_mcp_submit_vote(p_poll_id, p_selections, p_cannot_attend)`다.
- 함수는 `member_id`를 `auth.uid()`로만 채우고, 저장은 기존 RLS(본인 응답 + 화이트리스트 RESTRICTIVE)를 그대로 통과해야 한다. 서비스 롤 키는 여전히 쓰지 않는다.
- 검증 실패는 고정한 SQLSTATE(`22023` 입력, `55000` 열린 투표 아님, `P0002` 투표 없음, `42501` 로그인 없음)와 한국어 메시지로 던진다. 도구는 이 코드의 메시지만 `isError`로 그대로 전하고, 다른 DB 오류는 일반 메시지로 감춘다.
- 쓰기 도구는 `readOnlyHint: false`와 동작에 맞는 `destructiveHint`·`idempotentHint`·`openWorldHint`를 적는다. 이전 응답을 덮어쓰는 `submit_vote`는 `destructiveHint: true`라 Claude가 실행 전에 확인을 받는다.

## 대안

- Edge Function(Deno)에서 검증한 뒤 테이블에 upsert: 앱 규칙을 Deno에 한 번 더 쓰게 되고, 나중에 생기는 다른 쓰기 경로가 같은 검사를 거치지 않는다.
- DB에 CHECK 제약·트리거로 검증: 앱이 저장한 예전 응답(숫자 날짜)까지 막을 수 있고, 투표 후보가 다른 테이블에 있어 트리거가 무거워진다.

## 결과

- 앱은 아직 테이블에 직접 upsert한다. 앱도 같은 함수를 쓰게 바꿀지는 이번 범위 밖이다.
- 검증 규칙이 앱(TypeScript)과 DB 함수(plpgsql) 두 곳에 있다. 규칙을 바꾸면 둘 다 고치고 `supabase/tests/checkin_mcp_submit_vote.sql`의 "앱 집계와 같게 잡힌다" 테스트로 맞는지 본다.
- 응답 저장에는 디스코드 알림이 없다(지금 알림은 투표 생성·확정만).
