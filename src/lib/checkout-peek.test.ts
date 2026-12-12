import { describe, expect, it } from "vitest";
import {
  entryReadPath,
  hiddenShelfCount,
  personTone,
  shelfAccentMonth,
  shouldDismissSheet,
  stepPeekIndex,
  swipeIntent,
  isShelfItemCollapsed,
} from "./checkout-peek";

const six = ["a", "b", "c", "d", "e", "f"];

describe("V45 체크아웃 서랍은 처음 4개만 보이고 더 보기로 펼친다", () => {
  it("접힌 서랍은 5번째부터 가려지고 남은 개수를 센다", () => {
    expect(six.map((_, i) => isShelfItemCollapsed(i, false))).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(hiddenShelfCount(six, false)).toBe(2);
  });

  it("펼치면 모두 보이고 남은 개수는 0이다", () => {
    expect(six.some((_, i) => isShelfItemCollapsed(i, true))).toBe(false);
    expect(hiddenShelfCount(six, true)).toBe(0);
  });

  it("4개 이하면 더 보기가 없다", () => {
    expect(hiddenShelfCount(["a", "b", "c", "d"], false)).toBe(0);
    expect(hiddenShelfCount([], false)).toBe(0);
  });
});

describe("V46 옆 패널 이전·다음은 서랍 안에서만 넘어간다", () => {
  it("한 칸씩 움직이고 처음과 끝에서 멈춘다", () => {
    expect(stepPeekIndex(0, 1, 6)).toBe(1);
    expect(stepPeekIndex(5, 1, 6)).toBe(5);
    expect(stepPeekIndex(0, -1, 6)).toBe(0);
    expect(stepPeekIndex(3, -1, 6)).toBe(2);
  });

  it("항목이 없으면 0이다", () => {
    expect(stepPeekIndex(0, 1, 0)).toBe(0);
  });
});

describe("V47 이 회고 전체 읽기는 그 글의 모임 달 주소로 간다", () => {
  it("연도와 달을 채우고 글 id를 붙인다", () => {
    expect(entryReadPath(2026, { retroId: "abc-1", month: 4 })).toBe(
      "/2026/04/abc-1",
    );
    expect(entryReadPath(2026, { retroId: "x y", month: 11 })).toBe(
      "/2026/11/x%20y",
    );
  });
});

describe("V48 모바일 시트 손짓", () => {
  it("가로로 충분히 밀면 다음·이전, 세로가 크거나 짧으면 아무것도 아니다", () => {
    expect(swipeIntent(-80, 10)).toBe("next");
    expect(swipeIntent(80, -10)).toBe("prev");
    expect(swipeIntent(-30, 0)).toBeNull();
    expect(swipeIntent(-80, 90)).toBeNull();
  });

  it("아래로 충분히 끌거나 빠르게 쓸면 닫고, 조금 끌면 돌아온다", () => {
    expect(shouldDismissSheet(140, 0.1)).toBe(true);
    expect(shouldDismissSheet(60, 0.8)).toBe(true);
    expect(shouldDismissSheet(60, 0.1)).toBe(false);
    expect(shouldDismissSheet(-200, 2)).toBe(false);
  });
});

describe("V49 서랍·사람 색", () => {
  it("서랍마다 정해진 달 색을 쓰고 모르는 서랍은 먹색 계열 1월이다", () => {
    expect(shelfAccentMonth("game")).toBe(1);
    expect(shelfAccentMonth("music")).toBe(9);
    expect(shelfAccentMonth("unknown")).toBe(1);
  });

  it("사람은 목록 순서대로 달 색 1~12를 돌려 쓰고 목록에 없으면 1이다", () => {
    const people = ["a", "b", "c"];
    expect(personTone(people, "a")).toBe(1);
    expect(personTone(people, "c")).toBe(3);
    expect(personTone(people, "zzz")).toBe(1);
    expect(
      personTone(
        Array.from({ length: 13 }, (_, i) => `p${i}`),
        "p12",
      ),
    ).toBe(1);
  });
});
