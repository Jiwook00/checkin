import type { ReceivedComment } from "../types";
import { DEMO_COMMENTS } from "./comments";
import { DEMO_RETROSPECTIVES } from "./retrospectives";

export function getDemoReceivedComments(
  memberId: string,
  limit: number,
): ReceivedComment[] {
  const articles = new Map(
    DEMO_RETROSPECTIVES.filter((article) => article.member_id === memberId).map(
      (article) => [article.id, article],
    ),
  );
  return DEMO_COMMENTS.flatMap((comment) => {
    const article = articles.get(comment.retrospective_id);
    if (!article || comment.member_id === memberId) return [];
    const { member_id, session, title } = article;
    return [
      {
        ...comment,
        checkin_retrospectives: { member_id, session, title },
      },
    ];
  })
    .reverse()
    .slice(0, limit);
}
