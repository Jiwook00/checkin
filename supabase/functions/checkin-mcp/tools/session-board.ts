import type { SupabaseClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import {
  jsonContent,
  sessionLabel,
  SITE,
  type Tool,
  toolError,
} from "./shared.ts";

type SessionBoard = {
  posts: {
    id: string;
    author: string | null;
    title: string;
    presentation_order: number | null;
  }[];
  not_yet: string[];
};

type Db = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: {
      checkin_mcp_get_session_board: {
        Args: { p_session: string };
        Returns: SessionBoard;
      };
    };
  };
};

const seoulMonth = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
});

// 글은 다음 달 모임에서 발표한다. 서울의 이번 달에서 한 달을 뺀다.
function currentSession(): string {
  const [year, month] = seoulMonth.format(new Date()).split("-").map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

export const sessionBoard: Tool = {
  name: "get_session_board",
  config: {
    description:
      "회고 회차별로 올라온 글과 발표 순서, 아직 글을 올리지 않은 멤버의 닉네임을 조회합니다. 회차를 생략하면 서울 기준 지난달 회고를 조회합니다.",
    inputSchema: {
      session: z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
        .optional(),
    },
    annotations: { readOnlyHint: true },
  },
  handler: async (
    { session = currentSession() }: { session?: string },
    { db },
  ) => {
    const { data, error } = await (db as SupabaseClient<Db>).rpc(
      "checkin_mcp_get_session_board",
      { p_session: session },
    );
    if (error || !data) return toolError("회차 현황을 조회하지 못했습니다.");
    return jsonContent({
      session,
      session_label: sessionLabel(session),
      posts: data.posts.map(({ id, ...post }) => ({
        ...post,
        url: `${SITE}/articles/${id}`,
      })),
      not_yet: data.not_yet,
    });
  },
};
