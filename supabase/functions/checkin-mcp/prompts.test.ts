import {
  assert,
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createServer } from "./server.ts";
import { prompts } from "./prompts.ts";
import type { ToolContext } from "./tools/shared.ts";
import { WebStandardStreamableHTTPServerTransport } from "npm:@modelcontextprotocol/sdk@1.29.0/server/webStandardStreamableHttp.js";

async function call(method: string, params = {}) {
  const server = createServer({
    db: {},
    userId: "m",
  } as unknown as ToolContext);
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

Deno.test(
  "#353 initialize가 prompts 기능과 instructions를 알린다",
  async () => {
    const result = await call("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "t", version: "1" },
    });
    assert(result.capabilities.prompts);
    for (const name of [
      "list_comments_on_my_posts",
      "get_open_poll",
      "search_posts",
      "submit_vote",
    ]) {
      assertStringIncludes(result.instructions, name);
    }
    assertStringIncludes(result.instructions, "url");
  },
);

Deno.test("#353 prompts/list에 체크인 위젯 만들기가 있다", async () => {
  const result = await call("prompts/list");
  const widget = result.prompts.find(
    (p: { name: string }) => p.name === "checkin-widget",
  );
  assert(widget);
  assertEquals(widget.title, "체크인 위젯 만들기");
  for (const size of ["Small", "Medium", "Large"]) {
    assertStringIncludes(prompts[0].text, size);
  }
});

Deno.test("#353 prompts/get이 코드 상수의 요청문을 돌려준다", async () => {
  const result = await call("prompts/get", { name: "checkin-widget" });
  assertEquals(result.messages, [
    { role: "user", content: { type: "text", text: prompts[0].text } },
  ]);
});
