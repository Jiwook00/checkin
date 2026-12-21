import type { YearReviewData, YearReviewPerson } from "../../lib/year-review";
import type { Retrospective, VotePoll } from "../../types";
import type { ChapterDef } from "../../lib/checkout-story";
import type { EndData, GroupData } from "../../lib/checkout-end";
import {
  PERSON_STORY_CHAPTERS,
  endChapters,
  type PersonData,
} from "./chapters";
import { CONNECTION_CHAPTERS } from "./chapters/connection-chapters";
import type { CheckoutConnectionData } from "./chapters/connection-data";
import { Cover, First, Numbers } from "./chapters/OpeningChapters";

export type CheckoutData = EndData &
  PersonData &
  Pick<CheckoutConnectionData, "shelves" | "questions"> & {
    articles: Retrospective[];
    photoUrl: (objectPath: string) => string;
    activePoll: VotePoll | null | "error" | undefined;
    memberId: string;
  };

// App의 목록은 최근 글부터 오므로 같은 달이면 가장 먼저 올린 글을 남긴다.
export function checkoutFaces(
  person: YearReviewPerson,
  articles: Retrospective[],
) {
  const faces: NonNullable<PersonData["faces"]> = {};
  for (const article of articles) {
    if (
      article.member_id === person.memberId &&
      article.session.startsWith(`${person.year}-`)
    ) {
      faces[Number(article.session.slice(5))] = article.avatar;
    }
  }
  return faces;
}

export function checkoutGroup(
  person: YearReviewPerson,
  shared: YearReviewData | null,
  articles: Retrospective[],
): GroupData {
  const months = Array.from({ length: 11 }, (_, i) => {
    const session = `${person.year}-${String(i + 1).padStart(2, "0")}`;
    return articles
      .filter((article) => article.session === session)
      .map(({ member_id, avatar }) => ({ memberId: member_id, avatar }));
  });
  const posts = months.flat();
  return {
    meetings: shared?.stats.meetings ?? person.numbers.meetings,
    posts: shared?.stats.posts ?? posts.length,
    members:
      shared?.stats.members ??
      new Set(posts.map(({ memberId }) => memberId)).size,
    months,
  };
}

export const CHECKOUT_CHAPTERS: ChapterDef<CheckoutData>[] = [
  {
    id: "cover",
    title: "표지",
    bare: true,
    has: () => true,
    duration: 1240,
    Scene: Cover,
  },
  {
    id: "first",
    title: "첫 문장",
    has: ({ person }) => Boolean(person.first),
    duration: 1240,
    Scene: First,
  },
  {
    id: "numbers",
    title: "숫자",
    has: () => true,
    duration: 1480,
    Scene: Numbers,
  },
  ...PERSON_STORY_CHAPTERS,
  ...CONNECTION_CHAPTERS,
  ...endChapters<CheckoutData>(),
];
