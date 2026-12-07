import { describe, expect, it } from "vitest";
import {
  formatRecordArticleDate,
  getMeetingMonth,
  getRecordDayCountdown,
  getRecordMeeting,
  getRecordMonthStatus,
  getRecordNeighbors,
  groupRecordArticles,
} from "./record";

const confirmedPoll = {
  year: 2026,
  month: 11,
  session: "2월 회고",
  status: "confirmed",
  confirmed_date: "2026-11-14",
} as const;

function article(
  id: string,
  session: string,
  created_at = "2026-11-13T03:00:00Z",
  presentation_order: number | null = null,
) {
  return { id, session, created_at, presentation_order };
}

describe("기록 모임 달", () => {
  it("V10 회고 세션은 다음 해를 포함해 다음 달 모임으로 묶인다", () => {
    const november = article("nov", "2026-11");
    const december = article("dec", "2026-12");
    expect(groupRecordArticles([november, december])).toEqual(
      new Map([
        ["2026-12", [november]],
        ["2027-01", [december]],
      ]),
    );
    expect(getMeetingMonth("2026-13")).toBeNull();
  });

  it("V11 확정 일정, 알려진 날짜, 둘째 토요일 순으로 모임 날짜를 정한다", () => {
    const julyPoll = {
      ...confirmedPoll,
      year: 2023,
      month: 7,
      confirmed_date: "2023-07-04",
    };
    expect(getRecordMeeting("2023-07", [julyPoll])).toMatchObject({
      dates: ["2023-07-04"],
      source: "poll",
    });
    expect(getRecordMeeting("2023-07", [])).toMatchObject({
      dates: ["2023-07-03", "2023-07-08"],
      representativeDate: "2023-07-03",
      source: "known",
    });
    expect(getRecordMeeting("2026-02", [])).toMatchObject({
      dates: ["2026-02-08"],
      source: "known",
    });
    expect(getRecordMeeting("2023-02", [])).toMatchObject({
      dates: ["2023-02-11"],
      source: "estimated",
    });
    expect(getRecordMeeting("2026-03", [])).toMatchObject({
      dates: ["2026-03-14"],
      source: "estimated",
    });
    expect(getRecordMeeting("2026-08", [])).toMatchObject({
      dates: ["2026-08-08"],
      source: "estimated",
    });
  });

  it("V12 투표의 연·월로 확정 날짜를 모으고 중복이나 미확정 일정은 건너뛴다", () => {
    const meeting = getRecordMeeting("2026-11", [
      { ...confirmedPoll, confirmed_date: "2026-11-28" },
      { ...confirmedPoll, status: "closed", confirmed_date: null },
      { ...confirmedPoll, status: "open", confirmed_date: "2026-11-21" },
      { ...confirmedPoll, month: 12, confirmed_date: "2026-12-05" },
      confirmedPoll,
      confirmedPoll,
    ]);
    expect(meeting).toMatchObject({
      dates: ["2026-11-14", "2026-11-28"],
      representativeDate: "2026-11-14",
      source: "poll",
    });
  });

  it("V13 서울 날짜로 첫 모임과 글 작성일을 비교하고 이전 글의 날짜는 숨긴다", () => {
    const meeting = getRecordMeeting("2026-11", [
      confirmedPoll,
      { ...confirmedPoll, confirmed_date: "2026-11-28" },
    ]);
    const label = (createdAt: string) =>
      formatRecordArticleDate(article("a", "2026-10", createdAt), meeting);

    expect(label("2026-11-13T15:00:00Z")).toBe("모임 당일");
    expect(label("2026-11-13T14:59:59Z")).toBe("전날");
    expect(label("2026-11-10T23:00:00+09:00")).toBe("4일 전");
    expect(label("2026-10-15T00:00:00+09:00")).toBe("30일 전");
    expect(label("2026-10-14T23:59:59+09:00")).toBeNull();
    expect(label("2026-11-15T00:00:00+09:00")).toBeNull();
    expect(
      formatRecordArticleDate(
        article("old", "2026-01", "2026-02-08T03:00:00Z"),
        getRecordMeeting("2026-02", []),
      ),
    ).toBeNull();
  });

  it("V14 첫 모임 이전, 글 없는 달, 지난 확정·추정, 다가오는 달을 구분한다", () => {
    const now = new Date("2026-11-13T15:00:00Z");
    const status = (month: string, count: number) =>
      getRecordMonthStatus(getRecordMeeting(month, []), count, now);

    expect(status("2023-01", 0)).toBe("before-records");
    expect(status("2023-02", 1)).toBe("past-estimated");
    expect(status("2025-01", 0)).toBe("past-empty");
    expect(status("2026-02", 1)).toBe("past-confirmed");
    expect(status("2026-12", 0)).toBe("upcoming");
  });

  it("V14 첫 모임 당일까지 다가오는 달이고 D-day는 남은 날짜 중 가장 가까운 날 기준이다", () => {
    const meeting = getRecordMeeting("2026-11", [
      confirmedPoll,
      { ...confirmedPoll, confirmed_date: "2026-11-28" },
    ]);
    const before = new Date("2026-11-12T16:00:00Z");
    const first = new Date("2026-11-13T15:00:00Z");
    const between = new Date("2026-11-14T15:00:00Z");
    const second = new Date("2026-11-27T15:00:00Z");
    const after = new Date("2026-11-28T15:00:00Z");

    expect(getRecordMonthStatus(meeting, 1, first)).toBe("upcoming");
    expect(getRecordMonthStatus(meeting, 1, between)).toBe("past-confirmed");
    expect(getRecordDayCountdown(meeting, before)).toBe(1);
    expect(getRecordDayCountdown(meeting, first)).toBe(0);
    expect(getRecordDayCountdown(meeting, between)).toBe(13);
    expect(getRecordDayCountdown(meeting, second)).toBe(0);
    expect(getRecordDayCountdown(meeting, after)).toBeNull();
  });

  it("V15 카드 순서에서 읽기의 이전·다음 글을 찾는다", () => {
    const late = article("late", "2026-10", "2026-11-10T04:00:00Z");
    const first = article("first", "2026-10", undefined, 8);
    const early = article("early", "2026-10", "2026-11-10T03:00:00Z");
    const second = article("second", "2026-10", undefined, 3);
    const input = [
      late,
      article("other-month", "2026-09"),
      second,
      first,
      early,
    ];
    const cards = groupRecordArticles(input).get("2026-11") ?? [];

    expect(cards).toEqual([first, second, early, late]);
    expect(getRecordNeighbors(cards, "first")).toEqual({
      previous: null,
      next: second,
    });
    expect(getRecordNeighbors(cards, "early")).toEqual({
      previous: second,
      next: late,
    });
    expect(getRecordNeighbors(cards, "late")).toEqual({
      previous: early,
      next: null,
    });
    expect(getRecordNeighbors(cards, "other-month")).toEqual({
      previous: null,
      next: null,
    });
    expect(input.map(({ id }) => id)).toEqual([
      "late",
      "other-month",
      "second",
      "first",
      "early",
    ]);
  });
});
