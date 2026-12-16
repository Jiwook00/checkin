import { z } from "npm:zod@3.25.76";
import { toMarkdown } from "../../_shared/retro-markdown.ts";
import {
  jsonContent,
  parseSessionRange,
  sessionLabel,
  SITE,
  type Tool,
  toolError,
} from "./shared.ts";

type QuestionRow = { session: string; question: string };

type PostRow = {
  id: string;
  member_id: string;
  title: string;
  content_markdown: string | null;
  checkin_members: { nickname: string | null } | null;
};

const SESSION = /^\d{4}-(0[1-9]|1[0-2])$/;

export const listCommonQuestions: Tool = {
  name: "list_common_questions",
  config: {
    description:
      "회고 회차(YYYY-MM)별 '이번 달 공통 질문' 목록을 회차 순으로 조회합니다. session_from·session_to를 생략하면 전체입니다. 답은 따로 저장되지 않고 그 회차 글 본문 안에 있으니, 답이 궁금하면 get_common_question을 부르세요.",
    inputSchema: {
      session_from: z.string().optional(),
      session_to: z.string().optional(),
    },
    annotations: { readOnlyHint: true },
  },
  handler: async (
    {
      session_from,
      session_to,
    }: {
      session_from?: string;
      session_to?: string;
    },
    ctx,
  ) => {
    const from = session_from ?? session_to;
    const to = session_to ?? session_from;
    if (from !== undefined && to !== undefined) {
      const range = parseSessionRange(from, to);
      if (!range.ok) return range.error;
    }
    // status 조건은 RLS가 이미 건다. 요청에도 명시해 의도를 남긴다
    let query = ctx.db
      .from("checkin_session_questions")
      .select("session,question")
      .eq("status", "approved");
    if (from !== undefined) query = query.gte("session", from);
    if (to !== undefined) query = query.lte("session", to);
    const { data, error } = await query.order("session", { ascending: true });
    if (error) return toolError("공통 질문을 불러오지 못했습니다.");
    return jsonContent(
      (data as QuestionRow[]).map(({ session, question }) => ({
        session,
        session_label: sessionLabel(session),
        question,
      })),
    );
  },
};

export const getCommonQuestion: Tool = {
  name: "get_common_question",
  config: {
    description:
      "한 회고 회차(YYYY-MM)의 공통 질문과 그 회차 글 본문(마크다운)을 함께 돌려줍니다. 답은 따로 저장되지 않는다. 멤버가 그 회차 글 본문 안에 자유롭게 답했으니, 답은 글 본문 안에 있다. 본문에서 질문에 대한 답을 찾아 요약하라. member에 닉네임을 주면 그 멤버 글만, 'me'를 주면 내 글만 돌려줍니다.",
    inputSchema: {
      session: z.string(),
      member: z.string().optional(),
    },
    annotations: { readOnlyHint: true },
  },
  handler: async (
    { session, member }: { session: string; member?: string },
    ctx,
  ) => {
    if (!SESSION.test(session)) {
      return toolError("회차는 YYYY-MM 형식으로 입력해 주세요. 예: 2026-09");
    }
    const questions = await ctx.db
      .from("checkin_session_questions")
      .select("session,question")
      .eq("status", "approved")
      .eq("session", session);
    if (questions.error) return toolError("공통 질문을 불러오지 못했습니다.");
    const question = (questions.data as QuestionRow[])[0];
    if (!question) return toolError("그 회차에는 공통 질문이 없어요");

    let query = ctx.db
      .from("checkin_retrospectives")
      .select("id,member_id,title,content_markdown,checkin_members(nickname)")
      .eq("session", session);
    const wanted = member?.trim();
    if (wanted?.toLowerCase() === "me") {
      query = query.eq("member_id", ctx.userId);
    }
    const { data, error } = await query.order("created_at", {
      ascending: true,
    });
    if (error) return toolError("회고 글을 불러오지 못했습니다.");

    const rows = (data as unknown as PostRow[]).filter(
      (row) =>
        !wanted ||
        wanted.toLowerCase() === "me" ||
        row.checkin_members?.nickname?.trim().toLowerCase() ===
          wanted.toLowerCase(),
    );
    return jsonContent({
      session,
      session_label: sessionLabel(session),
      question: question.question,
      posts: rows.map((row) => ({
        post_id: row.id,
        author: { nickname: row.checkin_members?.nickname?.trim() ?? null },
        title: row.title,
        url: `${SITE}/articles/${row.id}`,
        markdown: toMarkdown(row.content_markdown ?? ""),
      })),
    });
  },
};
