// 체크아웃 자주 쓴 말·주제·한 줄들·이어진 이야기 장의 규칙 (docs/acceptance.md V110~V115, #330)
import { describe, expect, it } from "vitest";
import {
  foldLines,
  hasLines,
  hasStories,
  hasThemes,
  hasWords,
  monthLabel,
  rangeLabel,
  storyBridge,
  themeRows,
  underlineParts,
} from "./checkout-person-chapters";
import type { YearReviewPerson } from "./year-review";

const sentence = (month: number) => ({
  month,
  retroId: `r${month}`,
  text: "문장",
});
const line = (month: number) => ({
  ...sentence(month),
  source: "summary" as const,
});

describe("V110 월 표기", () => {
  it("월은 '1월' 식이고 이어진 달은 '4–10월'로 접는다", () => {
    expect(monthLabel(1)).toBe("1월");
    expect(rangeLabel(4, 10)).toBe("4–10월");
    expect(rangeLabel(5, 5)).toBe("5월");
  });
});

describe("V111 자주 쓴 말", () => {
  it("문장에서 밑줄 칠 글자를 앞·글자·뒤로 나눈다", () => {
    expect(underlineParts("오늘 산책을 했다", "산책")).toEqual({
      before: "오늘 ",
      mark: "산책",
      after: "을 했다",
    });
  });

  it("밑줄 칠 글자가 문장에 없으면 나누지 않는다", () => {
    expect(underlineParts("오늘은 쉬었다", "산책")).toEqual({
      before: "오늘은 쉬었다",
      mark: "",
      after: "",
    });
  });

  it("값이 없으면 장이 없다", () => {
    const p = (words: YearReviewPerson["words"]) => ({ words });
    expect(hasWords(p(null))).toBe(false);
    expect(hasWords(p({ list: [], sentences: [] }))).toBe(false);
    expect(
      hasWords(
        p({
          list: [{ word: "산책", count: 3 }],
          sentences: [{ ...sentence(1), word: "산책", mark: "산책" }],
        }),
      ),
    ).toBe(true);
  });
});

describe("V112 많이 쓴 주제", () => {
  it("최대 5개이고 몇 개월인지와 한 줄(없으면 생략)을 담는다", () => {
    const themes = Array.from({ length: 7 }, (_, i) => ({
      title: `주제${i}`,
      months: [1, 2, 3].slice(0, (i % 3) + 1),
      quote: i === 0 ? null : sentence(1),
    }));
    const rows = themeRows(themes);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatchObject({
      title: "주제0",
      label: "1개월",
      quote: null,
    });
    expect(rows[2]!.label).toBe("3개월");
    expect(hasThemes({ themes: [] })).toBe(false);
  });
});

describe("V113 나의 한 줄들", () => {
  it("글 없는 달이 하나면 '빈칸' 한 줄, 이어지면 접는다", () => {
    const rows = foldLines([1, 2, 4, 5, 6, 7, 9].map(line), 11);
    expect(rows.map((r) => r.kind)).toEqual([
      "line", // 1
      "line", // 2
      "gap", // 3
      "line", // 4
      "line", // 5
      "line", // 6
      "line", // 7
      "gap", // 8
      "line", // 9
      "gap", // 10–11
    ]);
    expect(rows[2]).toMatchObject({ kind: "gap", label: "3월", blank: true });
    expect(rows[9]).toMatchObject({
      kind: "gap",
      label: "10–11월",
      blank: false,
    });
  });

  it("글 없는 달이 모임 끝까지 이어지는 만큼만 접고, 글이 없으면 장이 없다", () => {
    expect(foldLines([line(1), line(2)], 2)).toHaveLength(2);
    expect(foldLines([line(3)], 3).map((r) => r.kind)).toEqual(["gap", "line"]);
    expect(hasLines({ lines: [] })).toBe(false);
  });
});

describe("V114 이어진 이야기", () => {
  const story = {
    title: "이야기",
    steps: [
      { month: 1, text: "시작" },
      { month: 4, text: "중간" },
      { month: 7, text: "끝" },
    ],
    from: sentence(1),
    to: sentence(7),
  };

  it("'N달 뒤'와 사이 달들을 만든다", () => {
    expect(storyBridge(story)).toEqual({
      gap: "6달 뒤",
      between: [{ month: 4, text: "중간" }],
    });
  });

  it("이어진 달 바로 뒤면 사이 달이 없다", () => {
    const b = storyBridge({
      ...story,
      steps: [story.steps[0]!, story.steps[2]!],
    });
    expect(b.between).toEqual([]);
  });

  it("값이 없으면 장이 없다", () => {
    expect(hasStories({ stories: [] })).toBe(false);
  });
});
