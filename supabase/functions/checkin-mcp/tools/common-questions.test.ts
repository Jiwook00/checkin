import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import {
  installFakeFetch,
  jsonResponse,
  type RecordedCall,
} from "../../_shared/testing.ts";
import { tools } from "./index.ts";

function find(name: string) {
  const tool = tools.find((tool) => tool.name === name);
  if (!tool) throw new Error(`${name}이 등록되지 않았습니다.`);
  return tool;
}

const db = () => createClient("https://local.example", "test-key");

const doc = JSON.stringify({
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "답은 커피" }] },
  ],
});

const posts = [
  {
    id: "p1",
    member_id: "u1",
    title: "11월 회고",
    content_markdown: doc,
    checkin_members: { nickname: " Iris " },
  },
  {
    id: "p2",
    member_id: "u2",
    title: "다른 글",
    content_markdown: "이미 마크다운",
    checkin_members: { nickname: "Mina" },
  },
];

const isQuestions = ({ url }: RecordedCall) =>
  url.includes("/rest/v1/checkin_session_questions");
const isPosts = ({ url }: RecordedCall) =>
  url.includes("/rest/v1/checkin_retrospectives");

Deno.test(
  "#347 list_common_questions: session·question만, approved 조건, 회차 표시, 읽기 전용",
  async () => {
    const fake = installFakeFetch((call) =>
      isQuestions(call)
        ? jsonResponse(200, [
            { session: "2026-11", question: "질문 11" },
            { session: "2026-12", question: "질문 12" },
          ])
        : undefined,
    );
    try {
      const tool = find("list_common_questions");
      assertEquals(tool.config.annotations.readOnlyHint, true);
      const schema = z.object(tool.config.inputSchema);
      const result = await tool.handler(
        schema.parse({ session_from: "2026-11", session_to: "2026-12" }),
        { db: db(), userId: "u1" },
      );
      const url = new URL(fake.calls[0].url);
      assertEquals(url.searchParams.get("select"), "session,question");
      assertEquals(url.searchParams.get("status"), "eq.approved");
      assertEquals(url.searchParams.getAll("session"), [
        "gte.2026-11",
        "lte.2026-12",
      ]);
      assertEquals(url.searchParams.get("order"), "session.asc");
      assertEquals(JSON.parse(result.content[0].text), [
        { session: "2026-11", session_label: "11월 회고", question: "질문 11" },
        {
          session: "2026-12",
          session_label: "2026년 회고",
          question: "질문 12",
        },
      ]);
      assertEquals(fake.unexpected, []);
    } finally {
      fake.restore();
    }
  },
);

Deno.test(
  "#347 list_common_questions: 회차를 생략하면 전체, 형식이 틀리면 도구 오류",
  async () => {
    const fake = installFakeFetch((call) =>
      isQuestions(call) ? jsonResponse(200, []) : undefined,
    );
    try {
      const tool = find("list_common_questions");
      const ok = await tool.handler({}, { db: db(), userId: "u1" });
      assertEquals(
        new URL(fake.calls[0].url).searchParams.getAll("session"),
        [],
      );
      assertEquals(JSON.parse(ok.content[0].text), []);
      const bad = await tool.handler(
        { session_from: "11월" },
        { db: db(), userId: "u1" },
      );
      assertEquals(bad.isError, true);
      assertEquals(fake.calls.length, 1);
    } finally {
      fake.restore();
    }
  },
);

Deno.test(
  "#347 get_common_question: 그 회차 글만 읽고 본문은 마크다운으로 바꾼다",
  async () => {
    const fake = installFakeFetch((call) =>
      isQuestions(call)
        ? jsonResponse(200, [{ session: "2026-11", question: "질문 11" }])
        : isPosts(call)
          ? jsonResponse(200, posts)
          : undefined,
    );
    try {
      const tool = find("get_common_question");
      assertEquals(tool.config.annotations.readOnlyHint, true);
      assertStringIncludes(tool.config.description, "글 본문 안에 있다");
      const schema = z.object(tool.config.inputSchema);
      const result = await tool.handler(schema.parse({ session: "2026-11" }), {
        db: db(),
        userId: "u1",
      });
      const q = new URL(fake.calls[0].url).searchParams;
      assertEquals(q.get("status"), "eq.approved");
      assertEquals(q.get("session"), "eq.2026-11");
      const p = new URL(fake.calls[1].url).searchParams;
      assertEquals(p.get("session"), "eq.2026-11");
      assertEquals(JSON.parse(result.content[0].text), {
        session: "2026-11",
        session_label: "11월 회고",
        question: "질문 11",
        posts: [
          {
            post_id: "p1",
            author: { nickname: "Iris" },
            title: "11월 회고",
            url: "https://monthly-checkin.vercel.app/articles/p1",
            markdown: "답은 커피",
          },
          {
            post_id: "p2",
            author: { nickname: "Mina" },
            title: "다른 글",
            url: "https://monthly-checkin.vercel.app/articles/p2",
            markdown: "이미 마크다운",
          },
        ],
      });
      assertEquals(fake.unexpected, []);
    } finally {
      fake.restore();
    }
  },
);

Deno.test(
  "#347 get_common_question: member 닉네임으로 거르고, me는 getUser id로 바뀐다",
  async () => {
    const fake = installFakeFetch((call) =>
      isQuestions(call)
        ? jsonResponse(200, [{ session: "2026-11", question: "질문 11" }])
        : isPosts(call)
          ? jsonResponse(
              200,
              new URL(call.url).searchParams.get("member_id") === "eq.u1"
                ? posts.slice(0, 1)
                : posts,
            )
          : undefined,
    );
    try {
      const tool = find("get_common_question");
      const byName = await tool.handler(
        { session: "2026-11", member: "mina" },
        { db: db(), userId: "u1" },
      );
      assertEquals(
        JSON.parse(byName.content[0].text).posts.map(
          (p: { post_id: string }) => p.post_id,
        ),
        ["p2"],
      );
      const me = await tool.handler(
        { session: "2026-11", member: "me" },
        { db: db(), userId: "u1" },
      );
      assertEquals(
        JSON.parse(me.content[0].text).posts.map(
          (p: { post_id: string }) => p.post_id,
        ),
        ["p1"],
      );
      const myPostsCall = fake.calls.filter(isPosts).at(-1)!;
      assertEquals(
        new URL(myPostsCall.url).searchParams.get("member_id"),
        "eq.u1",
      );
    } finally {
      fake.restore();
    }
  },
);

Deno.test(
  "#347 get_common_question: 질문이 없으면 도구 오류, 글이 없으면 posts []",
  async () => {
    let hasQuestion = false;
    const fake = installFakeFetch((call) =>
      isQuestions(call)
        ? jsonResponse(
            200,
            hasQuestion ? [{ session: "2026-11", question: "질문 11" }] : [],
          )
        : isPosts(call)
          ? jsonResponse(200, [])
          : undefined,
    );
    try {
      const tool = find("get_common_question");
      const none = await tool.handler(
        { session: "2026-11" },
        { db: db(), userId: "u1" },
      );
      assertEquals(none.isError, true);
      assertEquals(none.content[0].text, "그 회차에는 공통 질문이 없어요");
      hasQuestion = true;
      const empty = await tool.handler(
        { session: "2026-11" },
        { db: db(), userId: "u1" },
      );
      assertEquals(JSON.parse(empty.content[0].text).posts, []);
      const bad = await tool.handler(
        { session: "2026" },
        {
          db: db(),
          userId: "u1",
        },
      );
      assertEquals(bad.isError, true);
    } finally {
      fake.restore();
    }
  },
);
