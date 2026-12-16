# checkin-mcp

멤버의 JWT로 체크인 데이터를 읽고 쓰는 원격 MCP 서버 ([ADR 0018](../../../docs/madr/0018-remote-mcp.md)).

- `index.ts` — 인증(Bearer → `getUser`)·OAuth 메타데이터·전송만
- `server.ts` — `createServer(ctx)`: `tools/index.ts` 목록을 돌며 등록
- `tools/shared.ts` — `ToolContext { db, userId }`, `jsonContent`, `toolError`, 회차 범위 검증(`parseSessionRange`, 최대 12회차)·표시 이름
- `tools/<도구>.ts` — `{ name, config, handler }`를 내보낸다. 자기 RPC 타입을 그 파일 안에 선언한다

## 도구 추가 순서

1. `tools/<도구>.ts` + 옆 `<도구>.test.ts` (실패하는 테스트부터)
2. `tools/index.ts` 목록에 한 줄
3. DB 함수 마이그레이션 파일 하나
4. pgTAP `supabase/tests/checkin_mcp_<도구>.sql` 하나

## 규칙

- 읽기 도구는 `annotations: { readOnlyHint: true }`
- 쓰기 도구는 검증과 저장을 `SECURITY INVOKER` DB 함수 하나에 둔다 ([ADR 0019](../../../docs/madr/0019-remote-mcp-writes.md)). `readOnlyHint: false`와 `destructiveHint`·`idempotentHint`·`openWorldHint`를 적는다
- 서비스 롤 키 금지. `ctx.db`(호출자 JWT)와 RLS로만 읽고 쓴다. `ctx.userId`는 입력으로 바꿀 수 없다
- 출력은 JSON 텍스트 content (`jsonContent`). 오류는 한국어 메시지
- `tools/shared.ts`·`index.ts`는 도구 PR에서 고치지 않는다
