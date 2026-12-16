import type { SupabaseClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import { jsonContent, SITE, type Tool, toolError } from "./shared.ts";

type MyActivity = {
  posts: number;
  sessions_written: number;
  streak: number;
  comments_received: number;
  reactions_received: number;
  top_posts: {
    id: string;
    title: string;
    comment_count: number;
    reaction_count: number;
  }[];
};

type Db = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: {
      checkin_mcp_get_my_activity: {
        Args: { p_year: number };
        Returns: MyActivity;
      };
    };
  };
};

const seoulYear = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Seoul",
  year: "numeric",
});

export const myActivity: Tool = {
  name: "get_my_activity",
  config: {
    description:
      "내 회고 활동을 회차 연도별로 조회합니다. 작성 글과 회차 수, 가장 길게 연속으로 쓴 달 수, 내 글과 그 댓글의 반응 수, 내 글에 달린 댓글 수, 반응이 많은 상위 3편을 반환합니다. 연도를 생략하면 서울 기준 올해를 조회합니다.",
    inputSchema: { year: z.number().int().min(1000).max(9999).optional() },
    annotations: { readOnlyHint: true },
  },
  handler: async (
    { year = Number(seoulYear.format(new Date())) }: { year?: number },
    { db },
  ) => {
    // RPC는 자체적으로 auth.uid()를 확인한다. 대상 멤버를 받지 않는다.
    const { data, error } = await (db as SupabaseClient<Db>).rpc(
      "checkin_mcp_get_my_activity",
      { p_year: year },
    );
    if (error || !data) return toolError("내 활동을 조회하지 못했습니다.");
    const { top_posts, ...totals } = data;
    return jsonContent({
      ...totals,
      top_posts: top_posts.map(({ id, ...post }) => ({
        ...post,
        url: `${SITE}/articles/${id}`,
      })),
    });
  },
};
