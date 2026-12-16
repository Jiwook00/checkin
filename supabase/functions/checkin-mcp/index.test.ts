import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { installFakeFetch, jsonResponse } from "../_shared/testing.ts";
import { createHandler } from "./index.ts";

const project = "https://project.example";
const resource = project + "/functions/v1/checkin-mcp";
const metadata = resource + "/.well-known/oauth-protected-resource";
const handle = createHandler(project, "public-key", project);
const user = { id: "member-id" };

function rpc(method: string, params = {}) {
  return handle(
    new Request(resource, {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
        Authorization: "Bearer member-token",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  );
}

Deno.test(
  "#336 토큰 없이 메타데이터를 읽고, 없거나 잘못된 토큰은 401을 받는다",
  async () => {
    const fake = installFakeFetch(({ url }) =>
      url === project + "/auth/v1/user"
        ? jsonResponse(401, { msg: "invalid" })
        : undefined,
    );
    try {
      const discovery = await handle(new Request(metadata));
      assertEquals(await discovery.json(), {
        resource,
        authorization_servers: [project + "/auth/v1"],
        bearer_methods_supported: ["header"],
      });
      for (const response of [
        await handle(new Request(resource)),
        await rpc("tools/list"),
      ]) {
        assertEquals(response.status, 401);
        assertEquals(
          response.headers.get("WWW-Authenticate"),
          `Bearer resource_metadata="${metadata}"`,
        );
        await response.body?.cancel();
      }
      assertEquals(fake.calls.length, 1);
    } finally {
      fake.restore();
    }
  },
);

Deno.test(
  "#336 Streamable HTTP의 두 읽기 도구가 사용자 토큰으로만 조회한다",
  async () => {
    const comments = [
      {
        id: "comment-1",
        post_id: "post-1",
        post_title: "회고",
        author_name: "멤버",
        author_avatar_url: null,
        body_preview: "가".repeat(79) + "…",
        created_at: "2026-12-16T00:00:00Z",
      },
    ];
    const poll = {
      title: "2026년 12월 일정 투표",
      deadline: "2026-12-19",
      votes_by_date: [{ date: "2026-12-20", count: 2 }],
      has_responded: true,
    };
    let openPoll: typeof poll | null = poll;
    const fake = installFakeFetch(({ url, headers, body }) => {
      assertEquals(headers.get("apikey"), "public-key");
      assertEquals(headers.get("authorization"), "Bearer member-token");
      if (url === project + "/auth/v1/user") return jsonResponse(200, user);
      if (url === project + "/rest/v1/rpc/checkin_mcp_comments") {
        const limit = JSON.parse(body).p_limit;
        assertEquals([20, 50].includes(limit), true);
        return jsonResponse(200, comments);
      }
      if (url === project + "/rest/v1/rpc/checkin_mcp_open_poll") {
        return Response.json(openPoll);
      }
    });
    try {
      const init = await rpc("initialize", {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      });
      assertEquals((await init.json()).result.serverInfo.name, "checkin-mcp");
      const list = await (await rpc("tools/list")).json();
      assertEquals(
        list.result.tools
          .map(
            (tool: {
              name: string;
              annotations: { readOnlyHint: boolean };
            }) => [tool.name, tool.annotations.readOnlyHint],
          )
          .filter(
            ([name]: [string, boolean]) =>
              name === "list_comments_on_my_posts" ||
              name === "get_open_poll" ||
              name === "get_schedule_status",
          ),
        [
          ["list_comments_on_my_posts", true],
          ["get_open_poll", true],
          ["get_schedule_status", true],
        ],
      );

      const call = async (name: string, args = {}) => {
        return (
          await (await rpc("tools/call", { name, arguments: args })).json()
        ).result;
      };
      for (const args of [{}, { limit: 50 }]) {
        const result = await call("list_comments_on_my_posts", args);
        const { post_id: _postId, ...comment } = comments[0];
        assertEquals(JSON.parse(result.content[0].text), [
          {
            ...comment,
            url: "https://monthly-checkin.vercel.app/articles/post-1#comment-comment-1",
          },
        ]);
      }
      assertEquals(
        (await call("list_comments_on_my_posts", { limit: 51 })).isError,
        true,
      );
      assertEquals(JSON.parse((await call("get_open_poll")).content[0].text), {
        ...poll,
        url: "https://monthly-checkin.vercel.app/vote",
      });
      openPoll = null;
      assertEquals(
        JSON.parse((await call("get_open_poll")).content[0].text),
        null,
      );
      assertEquals(fake.unexpected, []);
      assertEquals(
        fake.calls.filter(({ url }) => url.includes("rpc/checkin_mcp_comments"))
          .length,
        2,
      );
    } finally {
      fake.restore();
    }
  },
);
