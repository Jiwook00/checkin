import type { SupabaseClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import {
  jsonContent,
  parseSessionRange,
  sessionLabel,
  SITE,
  type Tool,
  toolError,
} from "./shared.ts";

type SearchInput = {
  member?: string;
  session_from?: string;
  session_to?: string;
  query?: string;
  limit: number;
};

type SearchRow =
  | {
      id: string;
      title: string;
      session: string;
      nickname: string | null;
      avatar_url: string | null;
      preview: string;
      matched_in: "title" | "body" | null;
      available_nicknames: null;
    }
  | { available_nicknames: string[] };

type SearchDb = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: {
      checkin_mcp_search_posts: {
        Args: {
          p_member: string | null;
          p_from: string | null;
          p_to: string | null;
          p_query: string | null;
          p_limit: number;
        };
        Returns: SearchRow[];
      };
    };
  };
};

export const searchPosts: Tool = {
  name: "search_posts",
  config: {
    description:
      "멤버 닉네임, 회고 회차(YYYY-MM), 제목·본문 키워드로 회고 글을 검색합니다. 조건을 생략하면 최신 글의 미리보기와 링크를 조회합니다.",
    inputSchema: {
      member: z.string().optional(),
      session_from: z.string().optional(),
      session_to: z.string().optional(),
      query: z.string().optional(),
      limit: z.number().int().min(1).max(50).default(20),
    },
    annotations: { readOnlyHint: true },
  },
  handler: async (
    { member, session_from, session_to, query, limit }: SearchInput,
    ctx,
  ) => {
    const from = session_from ?? session_to;
    const to = session_to ?? session_from;
    if (from !== undefined && to !== undefined) {
      const range = parseSessionRange(from, to);
      if (!range.ok) return range.error;
    }

    const db = ctx.db as SupabaseClient<SearchDb>;
    const { data, error } = await db.rpc("checkin_mcp_search_posts", {
      p_member: member ?? null,
      p_from: session_from ?? null,
      p_to: session_to ?? null,
      p_query: query ?? null,
      p_limit: limit,
    });
    if (error) return toolError("회고 글을 검색하지 못했습니다.");
    const nicknames = data[0]?.available_nicknames;
    if (nicknames) {
      return toolError(
        `일치하는 멤버가 없습니다. 사용 가능한 닉네임 ${nicknames.join(", ") || "없음"}`,
      );
    }
    return jsonContent(
      data.flatMap((row) =>
        row.available_nicknames === null
          ? [
              {
                id: row.id,
                title: row.title,
                session: row.session,
                session_label: sessionLabel(row.session),
                author: { nickname: row.nickname, avatar_url: row.avatar_url },
                preview: row.preview,
                matched_in: row.matched_in,
                url: `${SITE}/articles/${row.id}`,
              },
            ]
          : [],
      ),
    );
  },
};
