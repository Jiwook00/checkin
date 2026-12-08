import { describe, expect, it } from "vitest";
import {
  formatRecordArticleDate,
  getMeetingMonth,
  formatRecordMeetingDate,
  getRecordCalendar,
  getRecordCurrentMonth,
  getRecordDayCountdown,
  getRecordDayMark,
  getRecordMeeting,
  getRecordMonthStatus,
  getRecordNeighbors,
  getRecordPreview,
  getRecordYear,
  getRecordYears,
  groupRecordArticles,
  shiftRecordMonth,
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
      date: "2023-07-04",
      source: "poll",
    });
    expect(getRecordMeeting("2026-02", [])).toMatchObject({
      date: "2026-02-08",
      source: "known",
    });
    expect(getRecordMeeting("2023-02", [])).toMatchObject({
      date: "2023-02-11",
      source: "estimated",
    });
    expect(getRecordMeeting("2026-03", [])).toMatchObject({
      date: "2026-03-14",
      source: "estimated",
    });
    expect(getRecordMeeting("2026-08", [])).toMatchObject({
      date: "2026-08-08",
      source: "estimated",
    });
  });

  it("V11 2023년 7월 모임은 3일 하루다", () => {
    expect(getRecordMeeting("2023-07", [])).toMatchObject({
      date: "2023-07-03",
      source: "known",
    });
  });

  it("V11 2026년 11월 모임은 두 확정 투표가 있어도 14일 하루다", () => {
    const laterPoll = { ...confirmedPoll, confirmed_date: "2026-11-28" };
    expect(
      getRecordMeeting("2026-11", [laterPoll, confirmedPoll]),
    ).toMatchObject({
      date: "2026-11-14",
      source: "poll",
    });
    expect(getRecordMeeting("2026-11", [laterPoll])).toMatchObject({
      date: "2026-11-14",
      source: "known",
    });
  });

  it("V12 투표의 연·월을 쓰고 확정된 날짜 중 가장 이른 하루를 고른다", () => {
    const early = { ...confirmedPoll, month: 10, confirmed_date: "2026-10-10" };
    const meeting = getRecordMeeting("2026-10", [
      { ...early, confirmed_date: "2026-10-24" },
      { ...early, confirmed_date: null },
      { ...early, status: "closed", confirmed_date: "2026-10-02" },
      { ...early, status: "open", confirmed_date: "2026-10-01" },
      { ...early, month: 9, confirmed_date: "2026-09-05" },
      { ...early, year: 2025, confirmed_date: "2025-10-11" },
      early,
      early,
    ]);
    expect(meeting).toMatchObject({
      date: "2026-10-10",
      source: "poll",
    });
  });

  it("V13 서울 날짜로 모임 날과 글 작성일을 비교하고 이전 글의 날짜는 숨긴다", () => {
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

  it("V14 모임 당일까지 다가오는 달이고 D-day는 모임이 지나면 비어 있다", () => {
    const meeting = getRecordMeeting("2026-11", [
      confirmedPoll,
      { ...confirmedPoll, confirmed_date: "2026-11-28" },
    ]);
    const before = new Date("2026-11-12T16:00:00Z");
    const meetingDay = new Date("2026-11-13T15:00:00Z");
    const after = new Date("2026-11-14T15:00:00Z");
    const laterPollDay = new Date("2026-11-27T15:00:00Z");

    expect(getRecordMonthStatus(meeting, 1, meetingDay)).toBe("upcoming");
    expect(getRecordMonthStatus(meeting, 1, after)).toBe("past-confirmed");
    expect(getRecordDayCountdown(meeting, before)).toBe(1);
    expect(getRecordDayCountdown(meeting, meetingDay)).toBe(0);
    expect(getRecordDayCountdown(meeting, laterPollDay)).toBeNull();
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

describe("기록 카드와 달력", () => {
  it("V16 카드 미리보기는 글자만 뽑아 두 줄로 자른다", () => {
    const doc = JSON.stringify({
      type: "doc",
      content: [
        { type: "heading", content: [{ type: "text", text: "한 일" }] },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "첫 " },
            { type: "text", text: "배포", marks: [{ type: "bold" }] },
            { type: "text", text: "까지 갔다" },
          ],
        },
        { type: "bulletList", content: [] },
      ],
    });
    expect(getRecordPreview(doc)).toBe("한 일 첫 배포까지 갔다");

    const markdown =
      "## 잘한 것\n\n- **매일** 30분 [커밋](https://a.dev)\n![이미지](https://a.dev/x.png)\n\n`코드` 끝";
    expect(getRecordPreview(markdown)).toBe("잘한 것 매일 30분 커밋 코드 끝");

    const long = getRecordPreview("가".repeat(300));
    expect(long).toBe("가".repeat(140) + "…");
    expect(getRecordPreview("")).toBe("");
    expect(getRecordPreview('{"type":"doc","content":[]}')).toBe("");
  });

  it("V17 이번 모임 달은 서울 날짜의 달이고 이전·다음 달은 해를 넘어 간다", () => {
    expect(getRecordCurrentMonth(new Date("2026-11-30T16:00:00Z"))).toBe(
      "2026-12",
    );
    expect(getRecordCurrentMonth(new Date("2026-11-30T14:59:00Z"))).toBe(
      "2026-11",
    );
    expect(shiftRecordMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftRecordMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftRecordMonth("2026-11", 0)).toBe("2026-11");
  });

  it("V17 달력은 일요일부터 온전한 주로 채우고 모임 날을 하나 표시한다", () => {
    // 2026-11-01은 일요일, 30일은 월요일
    const cells = getRecordCalendar("2026-11", "2026-11-14");
    expect(cells).toHaveLength(35);
    expect(cells[0]).toMatchObject({ date: "2026-11-01", inMonth: true });
    expect(cells[34]).toMatchObject({ date: "2026-12-05", inMonth: false });
    expect(cells.filter((cell) => cell.isMeeting).map((c) => c.date)).toEqual([
      "2026-11-14",
    ]);
    // 2026-12-01은 화요일이라 앞 두 칸이 11월 말
    const december = getRecordCalendar("2026-12", null);
    expect(december[0]).toMatchObject({ date: "2026-11-29", inMonth: false });
    expect(december.some((cell) => cell.isMeeting)).toBe(false);
  });

  it("V17 모임 날짜는 요일과 시각까지 한 줄로 쓴다", () => {
    expect(formatRecordMeetingDate("2026-11-07", "11:00")).toBe(
      "11월 7일 (토) 오전 11시",
    );
    expect(formatRecordMeetingDate("2026-12-12", "21:30")).toBe(
      "12월 12일 (토) 오후 9시 30분",
    );
    expect(formatRecordMeetingDate("2026-12-12", null)).toBe("12월 12일 (토)");
  });
});

describe("기록 연도 보기", () => {
  const now = new Date("2026-12-02T03:00:00Z");

  it("V18 연도 탭은 첫 모임 해부터 올해까지, 가까운 해가 먼저다", () => {
    expect(getRecordYears(now)).toEqual([2026, 2025, 2024, 2023]);
    expect(getRecordYears(new Date("2023-02-05T03:00:00Z"))).toEqual([2023]);
  });

  it("V18 열두 달은 V14 상태와 그달 글을 담고, 다음 모임 달 너머는 아직으로 둔다", () => {
    const articles = [
      article("jan-1", "2026-01"),
      article("jan-2", "2026-01"),
      article("sep", "2026-09"),
      article("oct", "2026-10"),
    ];
    const year = getRecordYear(2026, articles, [], now);
    expect(year.map(({ month }) => month)).toEqual(
      Array.from(
        { length: 12 },
        (_, i) => `2026-${String(i + 1).padStart(2, "0")}`,
      ),
    );
    const at = (month: number) => year[month - 1]!;
    expect(at(1).status).toBe("past-empty");
    expect(at(2).status).toBe("past-confirmed");
    expect(at(2).articles.map(({ id }) => id)).toEqual(["jan-1", "jan-2"]);
    expect(at(10).status).toBe("past-estimated");
    expect(at(11).status).toBe("past-confirmed");
    expect(at(12).status).toBe("upcoming");

    const early = getRecordYear(
      2026,
      articles,
      [],
      new Date("2026-03-10T03:00:00Z"),
    );
    expect(early[3]!.status).toBe("upcoming");
    expect(early[4]!.status).toBe("later");
    expect(early[4]!.articles).toEqual([]);
    expect(early[4]!.meeting.date).toBeNull();
    expect(getRecordYear(2023, [], [], now)[0]!.status).toBe("before-records");
    expect(getRecordYear(2023, [], [], now)[1]!.status).toBe("past-empty");
  });

  it("V18 달력의 모임 날 표시는 확정은 채움, 추정은 빈 동그라미, 다가오는 모임은 점선이다", () => {
    const mark = (month: string, count: number) => {
      const meeting = getRecordMeeting(month, []);
      return getRecordDayMark(
        meeting,
        getRecordMonthStatus(meeting, count, now),
      );
    };
    expect(mark("2026-02", 1)).toBe("confirmed");
    expect(mark("2026-10", 2)).toBe("estimated");
    expect(mark("2026-12", 0)).toBe("upcoming");
    expect(mark("2023-01", 0)).toBeNull();
  });
});
