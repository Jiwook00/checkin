import { describe, expect, it } from "vitest";
import {
  getAnnualReviewYear,
  getMeetingMonth,
  formatRecordMeetingDate,
  getRecordCalendar,
  getRecordCurrentMonth,
  getRecordDayCountdown,
  getRecordDayMark,
  getRecordMeeting,
  getRecordMonthStatus,
  getRecordNextMonth,
  getRecordOpenMonth,
  getRecordSchedule,
  getRecordNeighbors,
  cutRecordPreview,
  getRecordPreview,
  makeRecordPreview,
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
  it("V25 연간 회고는 지정된 모임 달에 표시하고 글의 모임 달은 유지한다", () => {
    const annual = article("annual", "2023-12");

    expect(getAnnualReviewYear("2024-01")).toBe(2023);
    expect(getRecordMeeting("2024-01", []).date).toBe("2024-01-03");
    expect(getAnnualReviewYear("2025-12")).toBe(2025);
    expect(getRecordMeeting("2025-12", []).date).toBe("2025-12-13");
    expect(getAnnualReviewYear("2027-01")).toBe(2026);
    expect(getRecordMeeting("2027-01", []).source).toBe("estimated");
    expect(getAnnualReviewYear("2024-12")).toBeNull();
    expect(getAnnualReviewYear("2025-01")).toBeNull();
    expect(groupRecordArticles([annual]).get("2024-01")).toEqual([annual]);
  });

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

  it("P10 카드는 DB 미리보기 칸의 앞 140자에 …을 붙여 지금 문구와 같다", () => {
    const long = "## 제목\n\n" + "가나다 ".repeat(100);
    const dbPreview = makeRecordPreview(long);
    expect(Array.from(dbPreview)).toHaveLength(300);
    expect(cutRecordPreview(dbPreview)).toBe(getRecordPreview(long));
    expect(cutRecordPreview("짧은 글")).toBe("짧은 글");
    expect(cutRecordPreview(null)).toBe("");
    expect(makeRecordPreview("😀".repeat(301))).toBe("😀".repeat(300));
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

  it("V26 연도 탭은 열린 모임 달이 다음 해 1월이면 그 해까지 표시한다", () => {
    const december = new Date("2026-12-31T14:59:00Z");
    const january = new Date("2026-12-31T15:00:00Z");
    expect(getRecordYears(december, "2027-01")).toEqual([
      2027, 2026, 2025, 2024, 2023,
    ]);
    expect(getRecordYears(december, "2026-12")[0]).toBe(2026);
    expect(getRecordYears(january, "2026-12")[0]).toBe(2027);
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

describe("기록 처음 열리는 달과 모임 뒤 흐름 (#190)", () => {
  const poll = (month: number, date: string, year = 2026) => ({
    year,
    month,
    session: "회고",
    status: "confirmed" as const,
    confirmed_date: date,
  });
  const at = (date: string) => new Date(`${date}T12:00:00+09:00`);

  it("V22 다음 모임 날짜가 확정되기 전에는 끝난 모임 달을 계속 연다", () => {
    expect(getRecordOpenMonth(at("2026-12-08"), [])).toBe("2026-11");
    expect(getRecordOpenMonth(at("2026-12-31"), [poll(12, "2026-12-12")])).toBe(
      "2026-12",
    );
  });

  it("V22 다음 모임 날짜가 확정되면 그 달을 연다", () => {
    expect(getRecordOpenMonth(at("2026-12-08"), [poll(12, "2026-12-12")])).toBe(
      "2026-12",
    );
  });

  it("V22 이번 달 모임이 남아 있으면 다음 달이 확정돼도 이번 달을 연다", () => {
    const polls = [poll(12, "2026-12-12"), poll(1, "2027-01-09", 2027)];
    expect(getRecordOpenMonth(at("2026-12-08"), polls)).toBe("2026-12");
    expect(getRecordOpenMonth(at("2026-12-13"), polls)).toBe("2027-01");
  });

  it("V22 12월 모임이 끝난 뒤 1월이 확정되면 해를 넘어 연다", () => {
    const december = poll(12, "2026-12-12");
    expect(getRecordOpenMonth(at("2026-12-20"), [december])).toBe("2026-12");
    expect(getRecordOpenMonth(at("2027-01-20"), [december])).toBe("2026-12");
    expect(
      getRecordOpenMonth(at("2026-12-20"), [
        december,
        poll(1, "2027-01-09", 2027),
      ]),
    ).toBe("2027-01");
  });

  it("V22 모임 당일까지는 그 달을 열고 11월 모임 전에도 11월을 연다", () => {
    expect(getRecordOpenMonth(at("2026-11-14"), [])).toBe("2026-11");
    expect(getRecordOpenMonth(at("2026-11-02"), [])).toBe("2026-11");
  });

  it("V23 다음 모임 달은 열린 달의 모임이 지났으면 그다음 달이다", () => {
    expect(getRecordNextMonth(at("2026-12-08"), [])).toBe("2026-12");
    expect(getRecordNextMonth(at("2026-12-08"), [poll(12, "2026-12-12")])).toBe(
      "2026-12",
    );
    expect(getRecordNextMonth(at("2026-12-20"), [poll(12, "2026-12-12")])).toBe(
      "2027-01",
    );
    expect(getRecordNextMonth(at("2026-11-02"), [])).toBe("2026-11");
  });

  it("V23 다음 모임 달의 날짜가 확정 전이면 정하는 중이고 투표가 있으면 투표 중이다", () => {
    const today = at("2026-12-08");
    const voting = [{ year: 2026, month: 12, status: "open" as const }];
    expect(getRecordSchedule("2026-12", today, [], voting)).toMatchObject({
      deciding: true,
      vote: "open",
    });
    expect(
      getRecordSchedule(
        "2026-12",
        today,
        [],
        [{ year: 2026, month: 12, status: "closed" as const }],
      ),
    ).toMatchObject({ deciding: true, vote: "open" });
    expect(getRecordSchedule("2026-12", today, [], [])).toMatchObject({
      deciding: true,
      vote: "none",
    });
    // 다른 달의 투표는 세지 않는다
    expect(
      getRecordSchedule(
        "2026-12",
        today,
        [],
        [{ year: 2026, month: 11, status: "open" as const }],
      ),
    ).toMatchObject({ vote: "none" });
  });

  it("V23 확정된 달과 다음 모임 달이 아닌 달은 정하는 중이 아니다", () => {
    const today = at("2026-12-08");
    expect(
      getRecordSchedule("2026-12", today, [poll(12, "2026-12-12")], []),
    ).toMatchObject({ deciding: false, vote: null });
    expect(getRecordSchedule("2026-11", today, [], [])).toMatchObject({
      deciding: false,
      vote: null,
    });
  });

  it("V24 다음 모임 달에는 날짜가 확정되지 않았어도 글을 올릴 수 있고 끝난 모임 달에는 없다", () => {
    const today = at("2026-12-08");
    expect(getRecordSchedule("2026-12", today, [], []).canAdd).toBe(true);
    expect(getRecordSchedule("2026-11", today, [], []).canAdd).toBe(false);
    // 12월 모임이 끝났고 1월 날짜가 없어도 1월에는 올릴 수 있다
    const january = at("2027-01-20");
    expect(
      getRecordSchedule("2027-01", january, [poll(12, "2026-12-12")], [])
        .canAdd,
    ).toBe(true);
    expect(
      getRecordSchedule("2026-12", january, [poll(12, "2026-12-12")], [])
        .canAdd,
    ).toBe(false);
  });

  it("V24 확정 전인 달에는 D-day를 붙이지 않는다", () => {
    const today = at("2026-12-08");
    expect(getRecordSchedule("2026-12", today, [], []).countdown).toBeNull();
    expect(
      getRecordSchedule("2026-12", today, [poll(12, "2026-12-12")], [])
        .countdown,
    ).toBe(4);
  });
});

it("V30 기록에서 비정상 모임 날짜는 날짜 미정으로 표시한다", () => {
  expect(formatRecordMeetingDate("invalid", "NaN:00")).toBe("날짜 미정");
  expect(formatRecordMeetingDate("2026-02-30", null)).toBe("날짜 미정");
  expect(formatRecordMeetingDate("2026-12-12", "99:99")).toBe("12월 12일 (토)");
});
