import type {
  Retrospective,
  RetrospectiveEngagement,
  VotePoll,
} from "../types";
import {
  FIRST_MEETING_MONTH,
  getRecordCurrentMonth,
  getRecordMeeting,
  getRecordToday,
  groupRecordArticles,
  shiftRecordMonth,
} from "./record";

// 프로필 화면(#231)이 쓰는 값. 화면 없이 계산만 한다.
type ProfileArticle = Pick<
  Retrospective,
  | "id"
  | "member_id"
  | "session"
  | "created_at"
  | "presentation_order"
  | "avatar"
>;
type ProfilePoll = Pick<
  VotePoll,
  "year" | "month" | "status" | "confirmed_date"
>;

export interface ProfileMoodCell {
  articleId: string;
  title: Retrospective["title"];
  avatar: Retrospective["avatar"];
}

export interface ProfileMoodRow {
  year: number;
  // 1월~12월 모임 달. 글이 없는 달은 null
  cells: (ProfileMoodCell | null)[];
}

function mine<Article extends ProfileArticle>(
  memberId: string,
  articles: readonly Article[],
): Article[] {
  return articles.filter((article) => article.member_id === memberId);
}

// V30: 연속 참여. 끝난 가장 최근 모임 달부터 거꾸로, 그 멤버의 글이 있는 달이 끊기지 않고 이어진 수.
// 다가오는 모임 달은 그달 글이 있을 때만 세고 없어도 끊지 않는다.
// 아무도 글을 쓰지 않은 달(모임이 없던 달)은 건너뛰고 끊김으로 세지 않는다.
export function getProfileStreak(
  memberId: string,
  articles: readonly ProfileArticle[],
  polls: readonly ProfilePoll[],
  now: Date,
): number {
  const everyone = groupRecordArticles(articles);
  const own = groupRecordArticles(mine(memberId, articles));
  const today = getRecordToday(now);
  let streak = 0;
  for (
    let month = shiftRecordMonth(getRecordCurrentMonth(now), 1);
    month >= FIRST_MEETING_MONTH;
    month = shiftRecordMonth(month, -1)
  ) {
    const { date } = getRecordMeeting(month, polls);
    const upcoming = date !== null && date >= today;
    if (own.has(month)) streak += 1;
    else if (!upcoming && everyone.has(month)) break;
  }
  return streak;
}

// V31: 감정 줄. 첫 글의 해부터 올해까지(더 뒤의 모임 달 글이 있으면 그 해까지) 가까운 해가 먼저이고,
// 해마다 열두 칸이다. 한 달에 글이 여럿이면 카드 순서의 앞 글을 쓴다.
export function getProfileMoodRows(
  memberId: string,
  articles: readonly (ProfileArticle & Pick<Retrospective, "title">)[],
  now: Date,
): ProfileMoodRow[] {
  const groups = groupRecordArticles(mine(memberId, articles));
  if (groups.size === 0) return [];
  const years = [...groups.keys()].map((month) => Number(month.slice(0, 4)));
  const first = Math.min(...years);
  const last = Math.max(
    ...years,
    Number(getRecordCurrentMonth(now).slice(0, 4)),
  );
  return Array.from({ length: last - first + 1 }, (_, index) => {
    const year = last - index;
    const cells = Array.from({ length: 12 }, (_, i) => {
      const month = `${String(year).padStart(4, "0")}-${String(i + 1).padStart(2, "0")}`;
      const article = groups.get(month)?.[0];
      return article
        ? {
            articleId: article.id,
            title: article.title,
            avatar: article.avatar,
          }
        : null;
    });
    return { year, cells };
  });
}

// V32: 그 멤버의 가장 이른 글의 모임 달. 글이 없으면 null.
export function getProfileFirstMonth(
  memberId: string,
  articles: readonly ProfileArticle[],
): string | null {
  const months = [...groupRecordArticles(mine(memberId, articles)).keys()];
  return months.sort()[0] ?? null;
}

// V33: 쓴 글 수와, 그 글들이 받은 반응·댓글 수. 참여 신호가 없는 글은 0으로 센다.
export function getProfileTotals(
  memberId: string,
  articles: readonly ProfileArticle[],
  engagement: Readonly<
    Record<
      string,
      Pick<RetrospectiveEngagement, "reaction_count" | "comment_count">
    >
  >,
) {
  const own = mine(memberId, articles);
  return {
    articles: own.length,
    reactions: own.reduce(
      (sum, { id }) => sum + (engagement[id]?.reaction_count ?? 0),
      0,
    ),
    comments: own.reduce(
      (sum, { id }) => sum + (engagement[id]?.comment_count ?? 0),
      0,
    ),
  };
}
