import {
  EXCLUDED_POSTS,
  isNoticePost,
  type YearReviewData,
  type YearReviewPerson,
} from "../../lib/year-review";
import type { Retrospective, VotePoll } from "../../types";
import type { ChapterDef } from "../../lib/checkout-story";
import type { EndData, GroupData } from "../../lib/checkout-end";
import { checkoutFaces } from "../../lib/checkout-faces";

export { checkoutFaces };
import {
  PERSON_STORY_CHAPTERS,
  endChapters,
  type PersonData,
} from "./chapters";
import { CONNECTION_CHAPTERS } from "./chapters/connection-chapters";
import type { CheckoutConnectionData } from "./chapters/connection-data";
import { Cover, First, Numbers } from "./chapters/OpeningChapters";
import MembersChapter, { type MembersData } from "./chapters/MembersChapter";
import { MEMBERS_ID } from "../../lib/checkout-story";

export type CheckoutData = EndData &
  PersonData &
  MembersData &
  Pick<CheckoutConnectionData, "shelves" | "questions"> & {
    articles: Retrospective[];
    photoUrl: (objectPath: string) => string;
    activePoll: VotePoll | null | "error" | undefined;
    memberId: string;
  };

export function checkoutGroup(
  person: YearReviewPerson,
  shared: YearReviewData | null,
  articles: Retrospective[],
): GroupData {
  const months = Array.from({ length: 11 }, (_, i) => {
    const session = `${person.year}-${String(i + 1).padStart(2, "0")}`;
    return articles
      .filter(
        (article) =>
          article.session === session &&
          // 결산 통계가 빼는 글은 얼굴로도 그리지 않는다 (#411)
          !isNoticePost(article.title) &&
          !EXCLUDED_POSTS.some(({ id }) => id === article.id),
      )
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
    // 표지의 숫자·얼굴 줄이 숫자 장의 같은 자리로 이어진다 (V154)
    morphTo: "numbers",
  },
  {
    id: "numbers",
    title: "숫자",
    has: ({ person }) => person.numbers.months.length > 0,
    duration: 3100,
    Scene: Numbers,
  },
  {
    id: "first",
    title: "첫 문장",
    has: ({ person }) => Boolean(person.first),
    duration: 1800,
    Scene: First,
  },
  ...PERSON_STORY_CHAPTERS,
  ...CONNECTION_CHAPTERS,
  ...endChapters<CheckoutData>(),
  {
    id: MEMBERS_ID,
    title: "다른 멤버의 체크아웃",
    has: ({ members }) => members.length > 1,
    duration: 1100,
    Scene: MembersChapter,
    shareImage: false,
  },
];
