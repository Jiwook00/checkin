import { describe, expect, it } from "vitest";
import { parseRecordPath, recordPath, recordYearPath } from "./record-route";

describe("기록 주소", () => {
  it("V19 연도 보기 주소는 기준 경로 아래 /연도이고 달·글 주소와 구분된다", () => {
    expect(recordYearPath(2026)).toBe(
      `${recordPath("2026-11").slice(0, -"/2026/11".length)}/2026`,
    );
    expect(parseRecordPath("2026")).toEqual({
      year: 2026,
      month: null,
      id: undefined,
    });
    expect(parseRecordPath("2026/")).toMatchObject({ year: 2026, month: null });
    expect(parseRecordPath("2026/11")).toMatchObject({
      year: null,
      month: "2026-11",
    });
    expect(parseRecordPath("2026/11/abc")).toMatchObject({
      year: null,
      month: "2026-11",
      id: "abc",
    });
    expect(parseRecordPath("20266")).toMatchObject({ year: null, month: null });
    expect(parseRecordPath(undefined)).toMatchObject({
      year: null,
      month: null,
    });
  });
});
