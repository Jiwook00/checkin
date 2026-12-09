import type { AvatarConfig, Retrospective } from "../types";
import { getArticleAvatar } from "./avatar";

// 멤버 이름 옆에 놓을 얼굴: 그 멤버가 가장 최근에 올린 글의 얼굴. 글이 없는 멤버는 항목이 없다
export function latestFaceByMember(
  articles: Pick<Retrospective, "member_id" | "created_at" | "avatar">[],
): Map<string, AvatarConfig> {
  const latest = new Map<string, (typeof articles)[number]>();
  for (const article of articles) {
    const seen = latest.get(article.member_id);
    if (!seen || article.created_at > seen.created_at) {
      latest.set(article.member_id, article);
    }
  }
  return new Map(
    [...latest].map(([id, { avatar }]) => [id, getArticleAvatar(avatar)]),
  );
}
