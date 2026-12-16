import type { SupabaseClient } from "npm:@supabase/supabase-js@2.97.0";
import { jsonContent, SITE, sessionLabel, type Tool } from "./shared.ts";

type ScheduleStatus = { state: string; session?: string } & Record<
  string,
  unknown
>;

type ScheduleStatusDb = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: {
      checkin_mcp_schedule_status: {
        Args: Record<never, never>;
        Returns: ScheduleStatus;
      };
    };
  };
};

export const scheduleStatus: Tool = {
  name: "get_schedule_status",
  config: {
    description:
      "다음 모임 일정 상태를 조회합니다. state는 confirmed(확정된 다음 모임: 날짜·시간·요일·온라인/오프라인·장소), voting(열린 투표), closed(마감 후 확정 전), none 중 하나이고, 활성 공지가 있으면 announcement로 함께 줍니다.",
    inputSchema: {},
    annotations: { readOnlyHint: true },
  },
  handler: async (_args, ctx) => {
    const db = ctx.db as SupabaseClient<ScheduleStatusDb>;
    const { data, error } = await db.rpc("checkin_mcp_schedule_status");
    if (error) throw new Error("일정 상태를 불러오지 못했습니다.");
    const { session, ...rest } = data;
    return jsonContent({
      ...rest,
      ...(data.state === "confirmed" && session
        ? { session_label: sessionLabel(session) }
        : {}),
      announcement: data.announcement ?? null,
      url: `${SITE}/vote`,
    });
  },
};
