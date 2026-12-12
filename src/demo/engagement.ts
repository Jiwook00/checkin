import type { RetrospectiveEngagement } from "../types";
import { DEMO_COMMENTS } from "./comments";
import { DEMO_REACTIONS } from "./reactions";
import { DEMO_RETROSPECTIVES } from "./retrospectives";

// 글별 참여 신호. checkin_retrospective_engagement 뷰와 같은 규칙으로 댓글·반응에서 계산한다:
// 글마다 한 줄, 반응은 글에 직접 단 것만 세고(댓글 반응 제외), 이모지는 많이 눌린 순(같으면 이모지 순) 최대 3개
export const DEMO_ENGAGEMENT: RetrospectiveEngagement[] =
  DEMO_RETROSPECTIVES.map((article) => {
    const tally = new Map<string, number>();
    let reactionCount = 0;
    for (const reaction of DEMO_REACTIONS) {
      if (
        reaction.target_type !== "retrospective" ||
        reaction.target_id !== article.id
      )
        continue;
      reactionCount += 1;
      tally.set(reaction.emoji, (tally.get(reaction.emoji) ?? 0) + 1);
    }
    return {
      retrospective_id: article.id,
      comment_count: DEMO_COMMENTS.filter(
        (comment) => comment.retrospective_id === article.id,
      ).length,
      reaction_count: reactionCount,
      reaction_emojis: [...tally]
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
        .slice(0, 3)
        .map(([emoji]) => emoji),
    };
  });
