import type { SupabaseClient } from "npm:@supabase/supabase-js@2.97.0";
import { z } from "npm:zod@3.25.76";
import { jsonContent, SITE, type Tool } from "./shared.ts";

type CommentRow = {
  id: string;
  post_id: string;
  post_title: string;
  author_name: string | null;
  author_avatar_url: string | null;
  body_preview: string;
  created_at: string;
};

type CommentsDb = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: {
      checkin_mcp_comments: {
        Args: { p_limit: number };
        Returns: CommentRow[];
      };
    };
  };
};

export const comments: Tool = {
  name: "list_comments_on_my_posts",
  config: {
    description:
      "내 회고 글에 다른 멤버가 달아 준 최근 댓글과 댓글 링크를 조회합니다.",
    inputSchema: { limit: z.number().int().min(1).max(50).default(20) },
    annotations: { readOnlyHint: true },
  },
  handler: async ({ limit }: { limit: number }, ctx) => {
    const db = ctx.db as SupabaseClient<CommentsDb>;
    const { data, error } = await db.rpc("checkin_mcp_comments", {
      p_limit: limit,
    });
    if (error) throw new Error("댓글을 불러오지 못했습니다.");
    return jsonContent(
      data.map(({ post_id, ...comment }) => ({
        ...comment,
        url: `${SITE}/articles/${post_id}#comment-${comment.id}`,
      })),
    );
  },
};
