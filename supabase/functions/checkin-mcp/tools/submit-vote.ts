import type { SupabaseClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import { jsonContent, SITE, type Tool, toolError } from "./shared.ts";

type Selection = { date: string; hours?: number[] };

type SavedVote = {
  poll_id: string;
  selected_dates: { date: string; hours: number[] }[];
  cannot_attend: boolean;
  updated_at: string;
  // 후보 날짜가 두 달에 걸치는지. 요약에 월을 붙일지 정한다 (src/lib/vote-select.ts)
  spans_months: boolean;
};

type SubmitVoteDb = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: {
      checkin_mcp_submit_vote: {
        Args: {
          p_poll_id: string;
          p_selections: Selection[];
          p_cannot_attend: boolean;
        };
        Returns: SavedVote;
      };
    };
  };
};

// checkin_mcp_submit_vote가 사용자에게 보여 줄 메시지와 함께 던지는 코드.
// 이 밖의 DB 오류는 내부 내용을 감춘다
const VALIDATION_CODES = new Set(["22023", "42501", "55000", "P0002"]);

// "12일 22:00, 13일 14:00·15:00" — 앱의 voteSelectionSummary와 같은 표기
export function voteSummary(saved: SavedVote): string {
  if (saved.cannot_attend) return "불참";
  return saved.selected_dates
    .map(({ date, hours }) => {
      const [, month, day] = date.split("-").map(Number);
      const label = `${saved.spans_months ? `${month}월 ` : ""}${day}일`;
      const times = hours
        .map((hour) => `${String(hour).padStart(2, "0")}:00`)
        .join("·");
      return `${label} ${times}`;
    })
    .join(", ");
}

// shared.ts의 annotations 타입은 readOnlyHint만 적는다. 도구 PR은 shared.ts를
// 고치지 않으므로(에픽 #341) 변수로 넘겨 나머지 힌트를 함께 보낸다
const annotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

export const submitVote: Tool = {
  name: "submit_vote",
  config: {
    description:
      "열린 일정 투표에 내 응답을 저장합니다. 이전 응답은 통째로 바뀝니다. get_open_poll로 poll_id와 후보 날짜를 먼저 확인하세요. 시간 그리드 날(uses_hour_grid)은 hour_range 안의 hours가 1개 이상 필요하고, 온라인 평일은 hours를 무시하고 weekday_time으로 저장합니다. 참석할 수 없으면 cannot_attend를 true로 보냅니다.",
    inputSchema: {
      poll_id: z.string().uuid(),
      cannot_attend: z.boolean().default(false),
      selections: z
        .array(
          z.object({
            date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            hours: z.array(z.number().int().min(0).max(23)).optional(),
          }),
        )
        .max(62)
        .default([]),
    },
    annotations,
  },
  handler: async (
    {
      poll_id,
      cannot_attend,
      selections,
    }: { poll_id: string; cannot_attend: boolean; selections: Selection[] },
    ctx,
  ) => {
    const db = ctx.db as SupabaseClient<SubmitVoteDb>;
    const { data, error } = await db.rpc("checkin_mcp_submit_vote", {
      p_poll_id: poll_id,
      p_selections: selections,
      p_cannot_attend: cannot_attend,
    });
    if (error) {
      return toolError(
        VALIDATION_CODES.has(error.code)
          ? error.message
          : "투표 응답을 저장하지 못했습니다.",
      );
    }
    const { spans_months: _spans, updated_at: _at, ...saved } = data;
    return jsonContent({
      ...saved,
      summary: voteSummary(data),
      url: `${SITE}/vote`,
    });
  },
};
