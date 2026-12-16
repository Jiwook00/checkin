import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import { installFakeFetch, jsonResponse } from "../../_shared/testing.ts";
import { tools } from "./index.ts";

const post = {
  id: "post-id",
  title: "<공지> 9월 회고",
  session: "2026-09",
  created_at: "2026-10-01T00:00:00Z",
  updated_at: null,
  content_type: "url",
  source_url: "https://example.com/post",
};

async function run(input: Record<string, unknown>, rows: unknown[]) {
  const tool = tools.find(({ name }) => name === "list_my_posts");
  if (!tool) throw new Error("list_my_posts가 등록되지 않았습니다.");
  assertEquals(tool.config.annotations.readOnlyHint, true);
  const fake = installFakeFetch(({ method, url }) =>
    method === "GET" &&
    new URL(url).pathname === "/rest/v1/checkin_retrospectives"
      ? jsonResponse(200, rows)
      : undefined,
  );
  try {
    const result = await tool.handler(
      z.object(tool.config.inputSchema).parse(input),
      {
        db: createClient("https://local.example", "test-key"),
        userId: "caller-id",
      },
    );
    assertEquals(fake.unexpected, []);
    return { result, urls: fake.calls.map(({ url }) => new URL(url)) };
  } finally {
    fake.restore();
  }
}

Deno.test(
  "#344 내 회고만 회차 범위와 게시 순으로 조회하고 전체 본문을 변환한다",
  async () => {
    const { result, urls } = await run(
      {
        session_from: "2026-09",
        session_to: "2026-11",
        member_id: "another-member",
      },
      [
        { ...post, content_markdown: "## URL 글" },
        {
          ...post,
          content_type: "written",
          source_url: null,
          content_markdown: JSON.stringify({
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [
                  {
                    type: "text",
                    text: "직접 쓴 글",
                    marks: [{ type: "bold" }],
                  },
                ],
              },
            ],
          }),
        },
        { ...post, content_markdown: " " },
      ],
    );
    const params = urls[0].searchParams;
    assertEquals(params.get("member_id"), "eq.caller-id");
    assertEquals(params.getAll("session"), ["gte.2026-09", "lte.2026-11"]);
    assertEquals(params.get("order"), "session.asc,created_at.asc,id.asc");
    const shared = {
      ...post,
      session_label: "9월 회고",
      url: "https://monthly-checkin.vercel.app/articles/post-id",
    };
    assertEquals(JSON.parse(result.content[0].text), [
      { ...shared, body_status: "full", markdown: "## URL 글" },
      {
        ...shared,
        content_type: "written",
        source_url: null,
        body_status: "full",
        markdown: "**직접 쓴 글**",
      },
      { ...shared, body_status: "link_only" },
    ]);
  },
);

Deno.test(
  "#344 미리보기 조회는 본문 열을 받지 않고 한쪽 회차만 주면 그 회차를 조회한다",
  async () => {
    const { result, urls } = await run(
      { session_to: "2026-09", include_body: false },
      [
        { ...post, preview: "미리보기", parse_status: "success" },
        { ...post, preview: null, parse_status: "failed" },
        {
          ...post,
          content_type: "written",
          source_url: null,
          preview: null,
          parse_status: null,
        },
      ],
    );
    const cols = urls[0].searchParams.get("select")?.split(",");
    assertEquals(
      cols?.filter((col) => col.startsWith("content_")),
      ["content_type"],
    );
    assertEquals(urls[0].searchParams.getAll("session"), [
      "gte.2026-09",
      "lte.2026-09",
    ]);
    assertEquals(
      JSON.parse(result.content[0].text).map(
        ({ body_status, preview, markdown }: Record<string, unknown>) => [
          body_status,
          preview,
          markdown,
        ],
      ),
      [
        ["full", "미리보기", undefined],
        ["link_only", null, undefined],
        ["full", null, undefined],
      ],
    );
  },
);

Deno.test(
  "#344 형식·순서·최대 회차 검증 실패는 요청 없이 도구 오류를 반환한다",
  async () => {
    for (const input of [
      { session_from: "9월" },
      { session_from: "2026-10", session_to: "2026-09" },
      { session_from: "2025-09", session_to: "2026-09" },
    ]) {
      const { result, urls } = await run(input, []);
      assertEquals(result.isError, true);
      assertEquals(urls, []);
    }
  },
);
