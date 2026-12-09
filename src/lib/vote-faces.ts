import type { AvatarConfig, Retrospective } from "../types";
import { getArticleAvatar } from "./avatar";

export interface VoteFace {
  memberId: string;
  avatar: AvatarConfig;
}

// 일정 배너에 세울 얼굴: 투표한 사람마다 그 사람의 가장 최근 글의 얼굴(없으면 기본 얼굴)
export function voteFaces(
  memberIds: string[],
  articles: Retrospective[],
): VoteFace[] {
  const latest = new Map<string, Retrospective>();
  for (const article of articles) {
    const current = latest.get(article.member_id);
    if (!current || article.created_at > current.created_at) {
      latest.set(article.member_id, article);
    }
  }
  return [...new Set(memberIds)].map((memberId) => ({
    memberId,
    avatar: getArticleAvatar(latest.get(memberId)?.avatar ?? null),
  }));
}
