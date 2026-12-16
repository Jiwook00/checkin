import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import { installFakeFetch, jsonResponse } from "../../_shared/testing.ts";
import { tools } from "./index.ts";

const input = {
  member: " Iris ",
  session_from: "2026-09",
  session_to: "2026-12",
  query: "커피%",
  limit: 3,
};

Deno.test(
  "#345 검색 입력 전달, 회차 표시, 글 링크, 읽기 전용 등록",
  async () => {
    const fake = installFakeFetch(({ url }) =>
      url.endsWith("/rpc/checkin_mcp_search_posts")
        ? jsonResponse(200, [
            {
              id: "post-id",
              title: "커피% 기록",
              session: "2026-12",
              nickname: "Iris",
              avatar_url: null,
              preview: "본문",
              matched_in: "title",
              available_nicknames: null,
            },
          ])
        : undefined,
    );
    try {
      const tool = tools.find((tool) => tool.name === "search_posts");
      if (!tool) throw new Error("search_posts가 등록되지 않았습니다.");
      const schema = z.object(tool.config.inputSchema);
      assertEquals(tool.config.annotations.readOnlyHint, true);
      assertEquals(schema.parse({}), { limit: 20 });
      assertEquals(schema.safeParse({ limit: 51 }).success, false);
      const db = createClient("https://local.example", "test-key");
      const result = await tool.handler(schema.parse(input), {
        db,
        userId: "member",
      });
      assertEquals(JSON.parse(fake.calls[0].body), {
        p_member: input.member,
        p_from: input.session_from,
        p_to: input.session_to,
        p_query: input.query,
        p_limit: input.limit,
      });
      assertEquals(JSON.parse(result.content[0].text), [
        {
          id: "post-id",
          title: "커피% 기록",
          session: "2026-12",
          session_label: "2026년 회고",
          author: { nickname: "Iris", avatar_url: null },
          preview: "본문",
          matched_in: "title",
          url: "https://monthly-checkin.vercel.app/articles/post-id",
        },
      ]);
      assertEquals(fake.unexpected, []);
    } finally {
      fake.restore();
    }
  },
);

Deno.test("#345 알 수 없는 닉네임이면 도구 오류와 후보 닉네임", async () => {
  const fake = installFakeFetch(({ url }) =>
    url.endsWith("/rpc/checkin_mcp_search_posts")
      ? jsonResponse(200, [{ available_nicknames: ["Iris", "다른 멤버"] }])
      : undefined,
  );
  try {
    const tool = tools.find((tool) => tool.name === "search_posts");
    if (!tool) throw new Error("search_posts가 등록되지 않았습니다.");
    const db = createClient("https://local.example", "test-key");
    const result = await tool.handler(
      z.object(tool.config.inputSchema).parse({ member: "unknown" }),
      { db, userId: "member" },
    );
    assertEquals(result.isError, true);
    assertStringIncludes(result.content[0].text, "Iris");
    assertStringIncludes(result.content[0].text, "다른 멤버");
    assertEquals(fake.unexpected, []);
  } finally {
    fake.restore();
  }
});
