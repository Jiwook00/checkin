// V154 표지 다음은 숫자 장이다. 표지의 숫자·얼굴 줄이 그 자리로 이어진다 (#395 후속)
import { describe, expect, it } from "vitest";
import { checkoutFixture } from "../../dev/checkout-story-fixtures";
import { pickChapters } from "../../lib/checkout-story";
import { CHECKOUT_CHAPTERS } from "./checkout-chapters";

describe("V154 표지 → 숫자 장 잇기", () => {
  it("V154 장 순서는 표지 → 숫자 → 첫 문장이고 표지만 숫자 장으로 이어진다", () => {
    const chapters = pickChapters(CHECKOUT_CHAPTERS, checkoutFixture("many"));
    expect(chapters.slice(0, 3).map((c) => c.id)).toEqual([
      "cover",
      "numbers",
      "first",
    ]);
    expect(chapters.filter((c) => c.morphTo).map((c) => c.id)).toEqual([
      "cover",
    ]);
    expect(chapters[0]!.morphTo).toBe("numbers");
  });
});
