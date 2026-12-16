import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { FakeTime } from "https://deno.land/std@0.224.0/testing/time.ts";
import { createClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import { installFakeFetch, jsonResponse } from "../../_shared/testing.ts";
import { tools } from "./index.ts";

Deno.test(
  "#350 내 활동은 서울 기준 올해를 기본값으로 쓰고 대상 멤버를 입력받지 않는다",
  async () => {
    const time = new FakeTime("2027-01-01T00:00:00+09:00");
    const totals = {
      posts: 3,
      sessions_written: 2,
      streak: 2,
      comments_received: 5,
      reactions_received: 8,
    };
    const top = { title: "한 해", comment_count: 2, reaction_count: 4 };
    const fake = installFakeFetch(({ url }) =>
      url.endsWith("/rpc/checkin_mcp_get_my_activity")
        ? jsonResponse(200, { ...totals, top_posts: [{ id: "post", ...top }] })
        : undefined,
    );
    try {
      const tool = tools.find(({ name }) => name === "get_my_activity");
      if (!tool) throw new Error("get_my_activity가 등록되지 않았습니다.");
      const schema = z.object(tool.config.inputSchema);
      assertEquals(tool.config.annotations.readOnlyHint, true);
      assertEquals(schema.safeParse({ year: 2026.5 }).success, false);
      const result = await tool.handler(
        schema.parse({ userId: "someone-else" }),
        {
          db: createClient("https://local.example", "test-key"),
          userId: "member",
        },
      );
      assertEquals(JSON.parse(fake.calls[0].body), { p_year: 2027 });
      assertEquals(JSON.parse(result.content[0].text), {
        ...totals,
        top_posts: [
          { ...top, url: "https://monthly-checkin.vercel.app/articles/post" },
        ],
      });
      assertEquals(fake.unexpected, []);
    } finally {
      fake.restore();
      time.restore();
    }
  },
);
