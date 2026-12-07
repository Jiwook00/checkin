import type { Retrospective } from "../types";

// #180에서 지운 옛 아카이브 화면이 쓰던 글·회고·멤버 집계. 연말 결산 이슈에서 다시 쓸 수 있도록 남겨 둔다.

export interface ArchiveMemberStat {
  member_id: string;
  nickname: string;
  avatar_url: string | null;
  articleCount: number;
}

export interface ArchiveSummary {
  articleCount: number;
  sessionCount: number;
  // 글 수 내림차순
  members: ArchiveMemberStat[];
}

// 집계에 필요한 필드만 받는다. 전체 Retrospective도 그대로 들어간다.
export type ArchiveRow = Pick<
  Retrospective,
  "member_id" | "session" | "checkin_members"
>;

export function summarizeArchive(articles: ArchiveRow[]): ArchiveSummary {
  const members = new Map<string, ArchiveMemberStat>();
  for (const article of articles) {
    let member = members.get(article.member_id);
    if (!member) {
      member = {
        member_id: article.member_id,
        nickname: article.checkin_members?.nickname ?? "알 수 없음",
        avatar_url: article.checkin_members?.avatar_url ?? null,
        articleCount: 0,
      };
      members.set(article.member_id, member);
    }
    member.articleCount++;
  }

  return {
    articleCount: articles.length,
    sessionCount: new Set(articles.map((article) => article.session)).size,
    members: [...members.values()].sort(
      (a, b) => b.articleCount - a.articleCount,
    ),
  };
}
