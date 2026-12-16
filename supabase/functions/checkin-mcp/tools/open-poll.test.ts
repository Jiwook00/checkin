import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { installFakeFetch, jsonResponse } from "../../_shared/testing.ts";
import { createHandler } from "../index.ts";

const project = "https://project.example";
const handle = createHandler(project, "public-key", project);

Deno.test(
  "#348 get_open_poll은 1단계 필드를 그대로 두고 투표에 필요한 필드를 더한다",
  async () => {
    const poll = {
      title: "2026년 12월 일정 투표",
      deadline: "2026-12-19",
      votes_by_date: [
        { date: "2026-12-18", count: 1, uses_hour_grid: false },
        { date: "2026-12-19", count: 0, uses_hour_grid: true },
      ],
      has_responded: true,
      poll_id: "poll-1",
      type: "online",
      weekday_time: "22:00",
      hour_range: { start: 10, end: 22 },
      my_response: {
        selected_dates: [{ date: "2026-12-18", hours: [22] }],
        cannot_attend: false,
      },
    };
    const fake = installFakeFetch(({ url }) => {
      if (url === project + "/auth/v1/user") {
        return jsonResponse(200, { id: "member-id" });
      }
      if (url === project + "/rest/v1/rpc/checkin_mcp_open_poll") {
        return jsonResponse(200, poll);
      }
    });
    try {
      const response = await handle(
        new Request(project + "/functions/v1/checkin-mcp", {
          method: "POST",
          headers: {
            Accept: "application/json, text/event-stream",
            "Content-Type": "application/json",
            Authorization: "Bearer member-token",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "get_open_poll", arguments: {} },
          }),
        }),
      );
      const { result } = await response.json();
      assertEquals(JSON.parse(result.content[0].text), {
        ...poll,
        url: "https://monthly-checkin.vercel.app/vote",
      });
    } finally {
      fake.restore();
    }
  },
);
