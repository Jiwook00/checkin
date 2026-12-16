import type { SupabaseClient } from "npm:@supabase/supabase-js@2.97.0";
import { jsonContent, SITE, type Tool } from "./shared.ts";

type OpenPoll = {
  title: string;
  deadline: string | null;
  votes_by_date: { date: string; count: number }[];
  has_responded: boolean;
};

type OpenPollDb = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: {
      checkin_mcp_open_poll: {
        Args: Record<never, never>;
        Returns: OpenPoll | null;
      };
    };
  };
};

export const openPoll: Tool = {
  name: "get_open_poll",
  config: {
    description:
      "열린 일정 투표, 날짜별 득표 수, 내 응답 여부를 조회합니다. 열린 투표가 없으면 null을 반환합니다.",
    inputSchema: {},
    annotations: { readOnlyHint: true },
  },
  handler: async (_args, ctx) => {
    const db = ctx.db as SupabaseClient<OpenPollDb>;
    const { data, error } = await db.rpc("checkin_mcp_open_poll");
    if (error) throw new Error("열린 일정 투표를 불러오지 못했습니다.");
    return jsonContent(data === null ? null : { ...data, url: `${SITE}/vote` });
  },
};
