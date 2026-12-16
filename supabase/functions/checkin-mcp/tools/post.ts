import { z } from "npm:zod@3.25.76";
import { toMarkdown } from "../../_shared/retro-markdown.ts";
import {
  jsonContent,
  sessionLabel,
  SITE,
  type Tool,
  toolError,
} from "./shared.ts";

export const POST_COLUMNS =
  "id,title,session,created_at,updated_at,content_type,source_url,parse_status";

type PostRow = {
  id: string;
  title: string;
  session: string;
  created_at: string;
  updated_at: string | null;
  content_type: "url" | "written";
  source_url: string | null;
  parse_status: string | null;
};

type BodyColumns = { content_markdown: string | null };
type PreviewColumns = { preview: string | null };
type Author = { nickname: string; avatar_url: string | null };

export function formatPost(row: PostRow & (BodyColumns | PreviewColumns)) {
  const {
    id,
    title,
    session,
    created_at,
    updated_at,
    content_type,
    source_url,
  } = row;
  const metadata = {
    id,
    title,
    session,
    session_label: sessionLabel(session),
    created_at,
    updated_at,
    content_type,
    source_url,
    url: `${SITE}/articles/${id}`,
  };
  const failed = content_type === "url" && row.parse_status === "failed";
  if ("preview" in row) {
    // 이미지뿐인 URL 글도 파싱이 성공했다면 본문을 읽을 수 있다.
    const hasBody =
      content_type === "written" ||
      Boolean(row.preview) ||
      row.parse_status === "ok" ||
      row.parse_status === "degraded";
    return {
      ...metadata,
      body_status: !failed && hasBody ? "full" : "link_only",
      preview: failed ? null : row.preview,
    };
  }
  const markdown = failed ? "" : toMarkdown(row.content_markdown ?? "");
  return markdown
    ? { ...metadata, body_status: "full", markdown }
    : { ...metadata, body_status: "link_only" };
}

export const post: Tool = {
  name: "get_post",
  config: {
    description:
      "글 ID로 볼 수 있는 회고 하나의 전체 마크다운 본문과 작성자를 조회합니다.",
    inputSchema: { post_id: z.string().uuid() },
    annotations: { readOnlyHint: true },
  },
  async handler({ post_id }: { post_id: string }, { db }) {
    const { data, error } = await db
      .from("checkin_retrospectives")
      .select(
        `${POST_COLUMNS},content_markdown,checkin_members!member_id(nickname,avatar_url)`,
      )
      .eq("id", post_id)
      .maybeSingle()
      .overrideTypes<
        (PostRow & BodyColumns & { checkin_members: Author | null }) | null,
        { merge: false }
      >();
    if (error) return toolError("글을 불러오지 못했어요.");
    if (!data) return toolError("글을 찾을 수 없어요.");
    return jsonContent({ ...formatPost(data), author: data.checkin_members });
  },
};
