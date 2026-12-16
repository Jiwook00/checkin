import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { FakeTime } from "https://deno.land/std@0.224.0/testing/time.ts";
import { createClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import { installFakeFetch, jsonResponse } from "../../_shared/testing.ts";
import { tools } from "./index.ts";

Deno.test(
  "#350 회차 현황판은 서울 기준 현재 회차와 발표 글 링크를 반환한다",
  async () => {
    const time = new FakeTime("2027-01-01T00:00:00+09:00");
    const fake = installFakeFetch(({ url }) =>
      url.endsWith("/rpc/checkin_mcp_get_session_board")
        ? jsonResponse(200, {
            posts: [
              {
                id: "post",
                author: "아이리스",
                title: "한 해",
                presentation_order: 8,
              },
            ],
            not_yet: ["피터"],
          })
        : undefined,
    );
    try {
      const tool = tools.find(({ name }) => name === "get_session_board");
      if (!tool) throw new Error("get_session_board가 등록되지 않았습니다.");
      const schema = z.object(tool.config.inputSchema);
      assertEquals(tool.config.annotations.readOnlyHint, true);
      assertEquals(schema.safeParse({ session: "2026-13" }).success, false);
      const result = await tool.handler(schema.parse({}), {
        db: createClient("https://local.example", "test-key"),
        userId: "member",
      });
      assertEquals(JSON.parse(fake.calls[0].body), { p_session: "2026-12" });
      assertEquals(JSON.parse(result.content[0].text), {
        session: "2026-12",
        session_label: "2026년 회고",
        posts: [
          {
            author: "아이리스",
            title: "한 해",
            presentation_order: 8,
            url: "https://monthly-checkin.vercel.app/articles/post",
          },
        ],
        not_yet: ["피터"],
      });
      assertEquals(fake.unexpected, []);
    } finally {
      fake.restore();
      time.restore();
    }
  },
);
