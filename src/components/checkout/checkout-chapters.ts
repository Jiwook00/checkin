import type { YearReviewData, YearReviewPerson } from "../../lib/year-review";
import type { Retrospective, VotePoll } from "../../types";
import type { ChapterDef } from "../../lib/checkout-story";
import { Cover, First, Numbers } from "./chapters/OpeningChapters";

export type CheckoutData = {
  person: YearReviewPerson;
  group: YearReviewData | null;
  articles: Retrospective[];
  photoUrl: (objectPath: string) => string;
  activePoll: VotePoll | null | "error" | undefined;
  memberId: string;
};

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
];
