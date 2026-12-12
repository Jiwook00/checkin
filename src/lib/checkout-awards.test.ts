import { describe, expect, it } from "vitest";
import {
  allAwardsOpen,
  awardMonth,
  PLAN_STEPS_SHOWN,
  timelineCellTitle,
  toggleAllAwards,
  visiblePlanSteps,
  winnersLabel,
} from "./checkout-awards";

describe("체크아웃 05 어워드·06 열한 달·07 1월의 나", () => {
  it("V50 수상자는 동점이면 점으로 이어 모두 보이고, 없으면 안내 문구다", () => {
    expect(winnersLabel(["대니"])).toBe("대니");
    expect(winnersLabel(["대니", "벨라"])).toBe("대니·벨라");
    expect(winnersLabel([])).toBe("이번엔 없어요");
  });

  it("V51 제목이 'N월 회고'뿐이면 첫 소제목으로 대신하고, 소제목이 없거나 다른 제목이면 제목 그대로다", () => {
    const cell = (title: string, heading?: string) => ({
      retroId: "r",
      title,
      ...(heading ? { heading } : {}),
    });
    expect(timelineCellTitle(cell("11월 회고", "월동 준비"))).toBe("월동 준비");
    expect(timelineCellTitle(cell(" 4월 회고 ", "봄바람"))).toBe("봄바람");
    expect(timelineCellTitle(cell("2026년 회고", "한 해"))).toBe("한 해");
    expect(timelineCellTitle(cell("10월 회고"))).toBe("10월 회고");
    expect(timelineCellTitle(cell("짝사랑", "다른 제목"))).toBe("짝사랑");
  });

  it("V52 어워드는 하나라도 닫혀 있으면 모두 열고, 모두 열려 있으면 모두 닫는다", () => {
    const ids = ["a", "b", "c"];
    expect(allAwardsOpen(new Set(["a", "b"]), ids)).toBe(false);
    expect(allAwardsOpen(new Set(ids), ids)).toBe(true);
    expect(allAwardsOpen(new Set(), [])).toBe(false);
    expect([...toggleAllAwards(new Set(["a"]), ids)]).toEqual(ids);
    expect(toggleAllAwards(new Set(ids), ids).size).toBe(0);
  });

  it("V53 1월의 나 흐름은 처음 4개만 보이고, 펼치면 모두 보이며, 4개 이하면 더 볼 게 없다", () => {
    const steps = Array.from({ length: 6 }, (_, i) => ({
      month: i + 2,
      text: `t${i}`,
    }));
    expect(PLAN_STEPS_SHOWN).toBe(4);
    expect(visiblePlanSteps(steps, false)).toEqual({
      shown: steps.slice(0, 4),
      hidden: 2,
    });
    expect(visiblePlanSteps(steps, true)).toEqual({ shown: steps, hidden: 0 });
    expect(visiblePlanSteps(steps.slice(0, 4), false).hidden).toBe(0);
  });

  it("V54 어워드는 달 색 8개를 순서대로 쓰고 8개를 넘으면 처음부터 다시 쓴다", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(awardMonth)).toEqual([
      1, 2, 3, 4, 5, 6, 9, 11,
    ]);
    expect(awardMonth(8)).toBe(1);
  });
});
