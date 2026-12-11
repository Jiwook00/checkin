import type { AvatarConfig, Retrospective } from "../types";
import { getArticleAvatar } from "./avatar";

export interface MemberFaceLook {
  avatar: AvatarConfig;
  // 회원 프로필 사진. 없으면 감정 얼굴을 보여 준다
  avatarUrl: string | null;
}

export interface VoteFace extends MemberFaceLook {
  memberId: string;
}

// 사진도 글도 없는 사람의 얼굴
export const DEFAULT_FACE: MemberFaceLook = {
  avatar: getArticleAvatar(null),
  avatarUrl: null,
};

// 일정 화면에 세울 얼굴: 투표한 사람마다 프로필 사진(avatarUrls).
// 사진이 없는 사람만 가장 최근 글의 감정 얼굴(없으면 기본 얼굴)을 쓴다
export function voteFaces(
  memberIds: string[],
  articles: Retrospective[],
  avatarUrls: Record<string, string | null | undefined> = {},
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
    avatarUrl: avatarUrls[memberId] || null,
  }));
}
