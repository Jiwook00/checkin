import {
  hasLines,
  hasStories,
  hasThemes,
  hasWords,
} from "../../../lib/checkout-person-chapters";
import { SUMMARY_ID, type ChapterDef } from "../../../lib/checkout-story";
import {
  hasGroup,
  hasJanuary,
  hasOwnPosts,
  hasRecord,
  type EndData,
} from "../../../lib/checkout-end";
import GroupChapter from "./GroupChapter";
import JanuaryChapter from "./JanuaryChapter";
import RecordChapter from "./RecordChapter";
import SummaryChapter from "./SummaryChapter";

import LinesScene from "./LinesChapter";
import type { PersonData } from "./person-data";
import StoriesScene from "./StoriesChapter";
import ThemesScene from "./ThemesChapter";
import WordsScene from "./WordsChapter";

export type { PersonData } from "./person-data";

/**
 * 자주 쓴 말 → 많이 쓴 주제 → 나의 한 줄들 → 이어진 이야기 (#330). 장 순서 배열(#329)에 이 순서 그대로 끼운다.
 * 데이터가 없는 장은 `pickChapters`가 뺀다.
 */
export const PERSON_STORY_CHAPTERS = [
  {
    id: "words",
    title: "자주 쓴 말",
    has: (d) => hasWords(d.person),
    duration: 3000,
    Scene: WordsScene,
  },
  {
    id: "themes",
    title: "많이 쓴 주제",
    has: (d) => hasThemes(d.person),
    duration: 2200,
    Scene: ThemesScene,
  },
  {
    id: "lines",
    title: "나의 한 줄들",
    has: (d) => hasLines(d.person),
    duration: 3000,
    Scene: LinesScene,
  },
  {
    id: "stories",
    title: "이어진 이야기",
    has: (d) => hasStories(d.person),
    duration: 3400,
    Scene: StoriesScene,
  },
] satisfies ChapterDef<PersonData>[];

/**
 * 체크아웃 마지막 네 장 (#332). 장 목록을 만드는 곳이 이 배열을 통째로 뒤에 붙인다.
 * 요약(`SUMMARY_ID`)이 1월 시간보다 앞이라 건너뛰기는 요약으로 가고, 1월 시간은 요약 뒤의 마지막 장이다
 */
export const END_CHAPTERS: ChapterDef<EndData>[] = [
  {
    id: "record",
    title: "나의 기록",
    has: hasRecord,
    duration: 1900,
    Scene: RecordChapter,
  },
  {
    id: "group",
    title: "모임",
    has: hasGroup,
    duration: 1800,
    Scene: GroupChapter,
  },
  {
    id: SUMMARY_ID,
    title: "한 장 요약",
    has: (d) => hasOwnPosts(d),
    duration: 1500,
    Scene: SummaryChapter,
  },
  {
    id: "january",
    title: "1월 시간",
    has: hasJanuary,
    duration: 900,
    Scene: JanuaryChapter,
  },
];

/**
 * `ChapterDef`의 Scene은 D에 대해 불변이라, `EndData`를 포함하는 더 큰 D의 장 목록에는 그대로 못 꽂힌다.
 * 장 목록을 만드는 쪽은 이 함수로 자기 D에 맞춰 받는다 (장은 `EndData`에 있는 칸만 읽는다)
 */
export function endChapters<D extends EndData>(): ChapterDef<D>[] {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- 위 설명대로 D가 EndData를 포함하면 안전하다
  return END_CHAPTERS as unknown as ChapterDef<D>[];
}
