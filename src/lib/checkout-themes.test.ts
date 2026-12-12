import { describe, expect, it } from "vitest";
import { orderThemePeople } from "./checkout-themes";
import type { YearReviewEntry, YearReviewTheme } from "./year-review";

const entry = (who: string, month: number): YearReviewEntry => ({
  who,
  month,
  retroId: `${who}-${month}`,
  title: `${month}월 회고`,
  excerpt: "테스트 발췌",
  images: [],
});

describe("F41 교집합 발췌", () => {
  it("멤버 순서로 모으고 각 사람의 글을 월순으로 정렬한다", () => {
    const people: YearReviewTheme["people"] = [
      { who: "구름", entries: [entry("구름", 4)] },
      { who: "도토리", entries: [entry("도토리", 11), entry("도토리", 2)] },
      { who: "나무", entries: [] },
      { who: "별", entries: [entry("별", 5)] },
    ];
    const ordered = orderThemePeople(["도토리", "구름", "나무"], people);
    expect(ordered.map(({ who }) => who)).toEqual(["도토리", "구름", "별"]);
    expect(ordered[0]?.entries.map(({ month }) => month)).toEqual([2, 11]);
    expect(people[1]?.entries.map(({ month }) => month)).toEqual([11, 2]);
  });
});
