import { describe, expect, it } from "vitest";
import {
  getWriteHeading,
  getWriteSessionOptions,
  formatSessionLabel,
} from "./write-session";

const values = (options: { value: string }[]) => options.map((o) => o.value);

describe("V34 글 쓰기 회차 선택지", () => {
  it("V34 지금 쓰는 회차와 그 전 두 회차를 최근 순으로 보여 준다", () => {
    const options = getWriteSessionOptions("2026-11");
    expect(options).toEqual([
      { value: "2026-11", label: "11월 회고" },
      { value: "2026-10", label: "10월 회고" },
      { value: "2026-09", label: "9월 회고" },
    ]);
  });

  it("V34 해를 넘어가도 이어진다. 12월 회차는 'YYYY년 회고'로 보인다", () => {
    const options = getWriteSessionOptions("2026-01");
    expect(options).toEqual([
      { value: "2026-01", label: "1월 회고" },
      { value: "2025-12", label: "2025년 회고" },
      { value: "2025-11", label: "11월 회고" },
    ]);
  });

  it("V34 수정 중인 글의 회차가 목록 밖이면 더하고, 최근 순을 지킨다", () => {
    expect(values(getWriteSessionOptions("2026-11", "2025-03"))).toEqual([
      "2026-11",
      "2026-10",
      "2026-09",
      "2025-03",
    ]);
    expect(values(getWriteSessionOptions("2026-11", "2026-12"))).toEqual([
      "2026-12",
      "2026-11",
      "2026-10",
      "2026-09",
    ]);
  });

  it("V34 수정 중인 글의 회차가 이미 목록에 있으면 중복 없이 한 번만 보인다", () => {
    expect(values(getWriteSessionOptions("2026-11", "2026-10"))).toEqual([
      "2026-11",
      "2026-10",
      "2026-09",
    ]);
  });

  it("V34 형식이 다른 옛 회차 값도 잃지 않고 맨 끝에 그대로 보인다", () => {
    expect(getWriteSessionOptions("2026-11", "예전 회차").at(-1)).toEqual({
      value: "예전 회차",
      label: "예전 회차",
    });
  });

  it("V34 저장 값은 YYYY-MM이고, 보이는 글과 모임 달 머리말이 따로 계산된다", () => {
    expect(formatSessionLabel("2026-11")).toBe("11월 회고");
    expect(formatSessionLabel("2026-12")).toBe("2026년 회고");
    expect(getWriteHeading("2026-11")).toEqual({
      meetingMonth: 12,
      text: "12월 모임에 올리는 11월 회고",
    });
    expect(getWriteHeading("2026-12")).toEqual({
      meetingMonth: 1,
      text: "1월 모임에 올리는 2026년 회고",
    });
    expect(getWriteHeading("예전 회차")).toEqual({
      meetingMonth: null,
      text: "예전 회차",
    });
  });
});
