// V148 올해 글이 없는 멤버 (#370)
import { describe, expect, it } from "vitest";
import { checkoutFixture } from "../../dev/checkout-story-fixtures";
import { pickChapters } from "../../lib/checkout-story";
import { CHECKOUT_CHAPTERS } from "./checkout-chapters";

describe("V148 글이 없는 멤버의 체크아웃", () => {
  it("표지 → 모임만 있고(1월 시간은 투표가 열려 있을 때 hasJanuary가 붙인다) 빈 장은 없다", () => {
    const base = checkoutFixture("many");
    const person = {
      ...base.person,
      first: null,
      words: null,
      themes: [],
      lines: [],
      stories: [],
      overlap: [],
      numbers: { posts: 0, chars: 0, months: [], meetings: 10 },
    };
    const data = {
      ...base,
      person,
      me: person,
      records: [],
      shelves: [],
      questions: [],
      members: [],
      vote: base.vote,
    };
    const ids = pickChapters(CHECKOUT_CHAPTERS, data).map((c) => c.id);
    expect(ids).toEqual(["cover", "group"]);
  });
});
