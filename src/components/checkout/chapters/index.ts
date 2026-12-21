import {
  hasLines,
  hasStories,
  hasThemes,
  hasWords,
} from "../../../lib/checkout-person-chapters";
import type { ChapterDef } from "../../../lib/checkout-story";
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
