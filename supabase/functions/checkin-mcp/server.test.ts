import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { z } from "npm:zod@3.25.76";
import { createServer } from "./server.ts";
import { jsonContent, type Tool, type ToolContext } from "./tools/shared.ts";
import { WebStandardStreamableHTTPServerTransport } from "npm:@modelcontextprotocol/sdk@1.29.0/server/webStandardStreamableHttp.js";

async function call(
  server: ReturnType<typeof createServer>,
  method: string,
  params = {},
) {
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    const response = await transport.handleRequest(
      new Request("https://x.example/mcp", {
        method: "POST",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      }),
    );
    return (await response.json()).result;
  } finally {
    await server.close();
  }
}

// 도구 구조를 바꿔도 목록 응답은 그대로여야 한다 (#336 기준 스냅샷)
Deno.test(
  "#342 tools/list가 1단계와 같은 두 도구를 같은 모양으로 돌려준다",
  async () => {
    const ctx = { db: {}, userId: "member-id" } as unknown as ToolContext;
    const result = await call(createServer(ctx), "tools/list");
    const legacyTools = result.tools.filter(
      ({ name }: { name: string }) =>
        name === "list_comments_on_my_posts" || name === "get_open_poll",
    );
    assertEquals(legacyTools, [
      {
        name: "list_comments_on_my_posts",
        description:
          "내 회고 글에 다른 멤버가 달아 준 최근 댓글과 댓글 링크를 조회합니다.",
        inputSchema: {
          type: "object",
          properties: {
            limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
          },
          additionalProperties: false,
          $schema: "http://json-schema.org/draft-07/schema#",
        },
        annotations: { readOnlyHint: true },
        execution: { taskSupport: "forbidden" },
      },
      {
        name: "get_open_poll",
        description:
          "열린 일정 투표, 날짜별 득표 수, 내 응답 여부를 조회합니다. 열린 투표가 없으면 null을 반환합니다.",
        inputSchema: {
          $schema: "http://json-schema.org/draft-07/schema#",
          type: "object",
          properties: {},
        },
        annotations: { readOnlyHint: true },
        execution: { taskSupport: "forbidden" },
      },
    ]);
  },
);

Deno.test(
  "#342 도구 핸들러는 호출자 id를 문맥으로 받고 입력으로 바꿀 수 없다",
  async () => {
    const seen: unknown[] = [];
    const probe: Tool = {
      name: "probe",
      config: {
        description: "문맥 확인",
        inputSchema: { limit: z.number().default(1) },
        annotations: { readOnlyHint: true },
      },
      handler: (args, ctx) => {
        seen.push([args, ctx.userId]);
        return jsonContent(ctx.userId);
      },
    };
    const ctx = { db: {}, userId: "member-id" } as unknown as ToolContext;
    const result = await call(createServer(ctx, [probe]), "tools/call", {
      name: "probe",
      arguments: { limit: 3, userId: "other-member" },
    });
    assertEquals(JSON.parse(result.content[0].text), "member-id");
    assertEquals(seen, [[{ limit: 3 }, "member-id"]]);
  },
);
