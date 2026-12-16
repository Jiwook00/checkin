import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { installFakeFetch, jsonResponse } from "../../_shared/testing.ts";
import { createHandler } from "../index.ts";

const project = "https://project.example";
const handle = createHandler(project, "public-key", project);
const pollId = "6f1c2a34-5b6d-4e7f-8a9b-0c1d2e3f4a5b";

async function rpc(method: string, params = {}) {
  const response = await handle(
    new Request(project + "/functions/v1/checkin-mcp", {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
        Authorization: "Bearer member-token",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  );
  return (await response.json()).result;
}

function fakeDb(rpcResponse: () => Response) {
  return installFakeFetch(({ url }) => {
    if (url === project + "/auth/v1/user") {
      return jsonResponse(200, { id: "member-id" });
    }
    if (url === project + "/rest/v1/rpc/checkin_mcp_submit_vote") {
      return rpcResponse();
    }
  });
}

Deno.test(
  "#348 submit_vote는 덮어쓰는 쓰기 도구로 알린다 (readOnlyHint가 true가 아니다)",
  async () => {
    const fake = fakeDb(() => jsonResponse(500, {}));
    try {
      const { tools } = await rpc("tools/list");
      const tool = tools.find(
        (t: { name: string }) => t.name === "submit_vote",
      );
      assertEquals(tool.annotations, {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      });
      assertEquals(tool.inputSchema.required, ["poll_id"]);
    } finally {
      fake.restore();
    }
  },
);

Deno.test(
  "#348 입력이 RPC 인자로 가고 저장된 응답과 앱 표기의 요약을 돌려준다",
  async () => {
    const saved = {
      poll_id: pollId,
      selected_dates: [
        { date: "2026-12-12", hours: [22] },
        { date: "2026-12-13", hours: [14, 15] },
      ],
      cannot_attend: false,
      updated_at: "2026-12-16T00:00:00Z",
      spans_months: false,
    };
    const fake = fakeDb(() => jsonResponse(200, saved));
    try {
      const result = await rpc("tools/call", {
        name: "submit_vote",
        arguments: {
          poll_id: pollId,
          selections: [
            { date: "2026-12-12" },
            { date: "2026-12-13", hours: [15, 14] },
          ],
        },
      });
      const sent = fake.calls.find(({ url }) =>
        url.endsWith("/rpc/checkin_mcp_submit_vote"),
      );
      assertEquals(sent?.headers.get("authorization"), "Bearer member-token");
      assertEquals(JSON.parse(sent!.body), {
        p_poll_id: pollId,
        p_selections: [
          { date: "2026-12-12" },
          { date: "2026-12-13", hours: [15, 14] },
        ],
        p_cannot_attend: false,
      });
      assertEquals(result.isError, undefined);
      assertEquals(JSON.parse(result.content[0].text), {
        poll_id: pollId,
        selected_dates: saved.selected_dates,
        cannot_attend: false,
        summary: "12일 22:00, 13일 14:00·15:00",
        url: "https://monthly-checkin.vercel.app/vote",
      });
      assertEquals(fake.unexpected, []);
    } finally {
      fake.restore();
    }
  },
);

Deno.test(
  "#348 후보가 두 달에 걸치면 요약에 월을 붙이고, 불참은 불참으로 적는다",
  async () => {
    let body: unknown = {
      poll_id: pollId,
      selected_dates: [{ date: "2027-01-02", hours: [10] }],
      cannot_attend: false,
      updated_at: "2026-12-16T00:00:00Z",
      spans_months: true,
    };
    const fake = fakeDb(() => jsonResponse(200, body));
    try {
      const call = async (args: Record<string, unknown>) =>
        JSON.parse(
          (await rpc("tools/call", { name: "submit_vote", arguments: args }))
            .content[0].text,
        );
      assertEquals(
        (await call({ poll_id: pollId, selections: [{ date: "2027-01-02" }] }))
          .summary,
        "1월 2일 10:00",
      );
      body = { ...(body as object), selected_dates: [], cannot_attend: true };
      assertEquals(
        (await call({ poll_id: pollId, cannot_attend: true })).summary,
        "불참",
      );
      assertEquals(JSON.parse(fake.calls.at(-1)!.body), {
        p_poll_id: pollId,
        p_selections: [],
        p_cannot_attend: true,
      });
    } finally {
      fake.restore();
    }
  },
);

Deno.test(
  "#348 DB 검증 오류 메시지가 도구 오류로 그대로 전해진다",
  async () => {
    const fake = fakeDb(() =>
      jsonResponse(400, {
        code: "22023",
        message: "후보에 없는 날짜입니다: 2026-12-31",
        details: null,
        hint: null,
      }),
    );
    try {
      const result = await rpc("tools/call", {
        name: "submit_vote",
        arguments: { poll_id: pollId, selections: [{ date: "2026-12-31" }] },
      });
      assertEquals(result.isError, true);
      assertEquals(
        result.content[0].text,
        "후보에 없는 날짜입니다: 2026-12-31",
      );
    } finally {
      fake.restore();
    }
  },
);

Deno.test(
  "#348 우리가 정한 코드가 아닌 DB 오류는 내부 메시지를 감춘다",
  async () => {
    const fake = fakeDb(() =>
      jsonResponse(500, { code: "XX000", message: "internal detail" }),
    );
    try {
      const result = await rpc("tools/call", {
        name: "submit_vote",
        arguments: { poll_id: pollId, selections: [{ date: "2026-12-12" }] },
      });
      assertEquals(result.isError, true);
      assertEquals(result.content[0].text, "투표 응답을 저장하지 못했습니다.");
    } finally {
      fake.restore();
    }
  },
);
