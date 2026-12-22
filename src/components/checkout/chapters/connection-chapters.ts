import type { ChapterDef } from "../../../lib/checkout-story";
import {
  type CheckoutConnectionData,
  personalDrawers,
  personalQuestions,
} from "./connection-data";
import {
  DrawerScene,
  QuestionsScene,
  AnswersScene,
  OverlapScene,
} from "./ConnectionScenes";

export const CONNECTION_CHAPTERS = [
  {
    id: "drawer",
    title: "나의 서랍",
    has: (d) => personalDrawers(d).length > 0,
    duration: 2400,
    Scene: DrawerScene,
  },
  {
    id: "questions",
    title: "공통 질문의 내 답",
    has: (d) => personalQuestions(d).length > 0,
    duration: 1900,
    Scene: QuestionsScene,
  },
  {
    id: "others",
    title: "같은 질문, 다른 사람의 답",
    has: (d) => personalQuestions(d).length > 0,
    duration: 2000,
    Scene: AnswersScene,
    shareImage: false,
  },
  {
    id: "overlap",
    title: "나와 겹친 사람",
    has: (d) => d.person.overlap.some(({ people }) => people.length),
    duration: 750,
    Scene: OverlapScene,
    shareImage: false,
  },
] satisfies ChapterDef<CheckoutConnectionData>[];
