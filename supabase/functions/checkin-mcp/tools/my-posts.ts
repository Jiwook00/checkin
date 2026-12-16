import { z } from "npm:zod@3.25.76";
import { formatPost, POST_COLUMNS } from "./post.ts";
import {
  jsonContent,
  parseSessionRange,
  type Tool,
  toolError,
} from "./shared.ts";

function currentSession(): string {
  // 서버 시간대와 관계없이 체크인 회차는 한국 시간으로 지난달이다.
  const [year, month] = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
  })
    .format(new Date())
    .split("-")
    .map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

type ListMyPostsInput = {
  session_from?: string;
  session_to?: string;
  include_body?: boolean;
};

export const myPosts: Tool = {
  name: "list_my_posts",
  config: {
    description:
      "내 회고를 회차 순으로 조회합니다. 회차(YYYY-MM)를 둘 다 생략하면 지난달 회고, 하나만 주면 그 회차를 조회합니다. 기본으로 전체 마크다운 본문을 반환하며 include_body를 false로 지정하면 미리보기를 반환합니다.",
    inputSchema: {
      session_from: z.string().optional(),
      session_to: z.string().optional(),
      include_body: z.boolean().default(true),
    },
    annotations: { readOnlyHint: true },
  },
  async handler(
    { session_from, session_to, include_body = true }: ListMyPostsInput,
    { db, userId },
  ) {
    const from = session_from ?? session_to ?? currentSession();
    const to = session_to ?? from;
    const range = parseSessionRange(from, to);
    if (!range.ok) return range.error;

    const columns = include_body ? "content_markdown" : "preview";
    const { data, error } = await db
      .from("checkin_retrospectives")
      .select(`${POST_COLUMNS},${columns}`)
      .eq("member_id", userId)
      .gte("session", from)
      .lte("session", to)
      .order("session")
      .order("created_at")
      .order("id")
      .overrideTypes<Parameters<typeof formatPost>[0][], { merge: false }>();
    if (error) return toolError("내 회고 목록을 불러오지 못했어요.");
    return jsonContent(data.map(formatPost));
  },
};
