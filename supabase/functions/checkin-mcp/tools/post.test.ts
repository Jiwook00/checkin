import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import { installFakeFetch, jsonResponse } from "../../_shared/testing.ts";
import { tools } from "./index.ts";

const postId = "72189d33-6642-4fe3-9275-ecc0a41f35af";

async function getPost(rows: unknown[]) {
  const tool = tools.find(({ name }) => name === "get_post");
  if (!tool) throw new Error("get_post가 등록되지 않았습니다.");
  assertEquals(tool.config.annotations.readOnlyHint, true);
  const schema = z.object(tool.config.inputSchema);
  assertEquals(schema.safeParse({ post_id: "bad-id" }).success, false);
  const fake = installFakeFetch(({ method, url }) => {
    const request = new URL(url);
    return method === "GET" &&
      request.pathname === "/rest/v1/checkin_retrospectives" &&
      request.searchParams.get("id") === `eq.${postId}` &&
      request.searchParams.get("member_id") === null
      ? jsonResponse(200, rows)
      : undefined;
  });
  try {
    const result = await tool.handler(schema.parse({ post_id: postId }), {
      db: createClient("https://local.example", "test-key"),
      userId: "caller-id",
    });
    assertEquals(fake.unexpected, []);
    assertEquals(fake.calls.length, 1);
    return result;
  } finally {
    fake.restore();
  }
}

Deno.test("#344 볼 수 있는 글 하나는 본문과 작성자를 반환한다", async () => {
  const post = {
    id: postId,
    title: "연말 회고",
    session: "2026-12",
    created_at: "2027-01-01T00:00:00Z",
    updated_at: null,
    content_type: "url",
    source_url: "https://example.com/post",
  };
  const author = { nickname: "Iris", avatar_url: null };
  const result = await getPost([
    { ...post, content_markdown: "# 회고", checkin_members: author },
  ]);
  assertEquals(JSON.parse(result.content[0].text), {
    ...post,
    author,
    session_label: "2026년 회고",
    body_status: "full",
    markdown: "# 회고",
    url: `https://monthly-checkin.vercel.app/articles/${postId}`,
  });
});

Deno.test(
  "#344 글이 없거나 보이지 않으면 한국어 도구 오류를 반환한다",
  async () => {
    assertEquals(await getPost([]), {
      isError: true,
      content: [{ type: "text", text: "글을 찾을 수 없어요." }],
    });
  },
);
