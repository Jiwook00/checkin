// 일정 투표 집계의 합격 기준 (docs/acceptance.md V 항목)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import VoteCalendar from "../components/vote/VoteCalendar";
import VoteResult from "../components/vote/VoteResult";
import type {
  DateInfo,
  TallyItem,
  VoteDateSelection,
  VotePoll,
  VoteResponse,
} from "../types";
import { getVoteResponses, upsertVoteResponse } from "./vote";
import { buildVoteDates } from "./vote-dates";
import {
  computeHourGridVotes,
  computeVoteTally,
  computeWeekdayVotes,
} from "./vote-tally";

const { upsert, readResponses } = vi.hoisted(() => ({
  upsert: vi.fn(),
  readResponses: vi.fn(),
}));
vi.mock("./supabase", () => ({
  supabase: {
    from: () => ({
      upsert,
      select: () => ({ eq: () => ({ overrideTypes: readResponses }) }),
    }),
  },
}));

// 2026년 3월: 5일(목)·6일(금)은 평일, 7일(토)은 주말
const THU: DateInfo = {
  date: "2026-03-05",
  month: 3,
  day: 5,
  dayName: "목",
  isWeekend: false,
};
const FRI: DateInfo = {
  date: "2026-03-06",
  month: 3,
  day: 6,
  dayName: "금",
  isWeekend: false,
};
const SAT: DateInfo = {
  date: "2026-03-07",
  month: 3,
  day: 7,
  dayName: "토",
  isWeekend: true,
};

function makePoll(type: VotePoll["type"] = "online"): VotePoll {
  return {
    id: "poll",
    type,
    location: null,
    date_from: "2026-03-05",
    date_to: "2026-03-07",
    dates: null,
    time_weekday: type === "online" ? "22:00" : null,
    time_start: "10:00",
    time_end: "22:00",
    vote_deadline: null,
    session: "2026-03",
    year: 2026,
    month: 3,
    status: "open",
    confirmed_date: null,
    confirmed_time: null,
    meeting_url: null,
    meeting_password: null,
    discord_event_id: null,
    discord_event_error: null,
    discord_event_synced_at: null,
    created_at: "2026-03-01T00:00:00Z",
    updated_at: "2026-03-01T00:00:00Z",
  };
}

function vote(memberId: string, selected: VoteDateSelection[]): VoteResponse {
  return {
    id: `response-${memberId}`,
    poll_id: "poll",
    member_id: memberId,
    selected_dates: selected,
    cannot_attend: false,
    created_at: "2026-03-01T00:00:00Z",
    updated_at: "2026-03-01T00:00:00Z",
  };
}

/** 캘린더를 실제로 그려서 날짜 칸에 적힌 인원을 읽는다 */
function calendarCounts(
  responses: VoteResponse[],
  dates: DateInfo[],
  poll: VotePoll,
): Record<string, number> {
  const html = renderToStaticMarkup(
    <VoteCalendar
      poll={poll}
      dates={dates}
      selectedDates={new Set()}
      activeDate={null}
      allWeekdayVotes={computeWeekdayVotes(responses, dates, poll.type)}
      allHourGridVotes={computeHourGridVotes(responses, dates, poll.type)}
      maxVoteCount={0}
      onToggleDate={() => {}}
    />,
  );

  const counts: Record<string, number> = {};
  for (const [, date, cell] of html.matchAll(
    /<button[^>]*data-date="([^"]+)"[^>]*>(.*?)<\/button>/g,
  )) {
    if (!date || !cell) continue;
    const count = />(\d+)명</.exec(cell)?.[1];
    if (count) counts[date] = Number(count);
  }
  return counts;
}

/** 현황 항목을 "일 시각 → 투표한 사람"으로 줄여 순서까지 비교한다 */
function summarize(tally: TallyItem[]) {
  return tally.map((item) => ({
    slot: `${item.day}일 ${item.time}`,
    count: item.count,
    voters: item.voters.map((v) => v.memberId),
  }));
}

describe("일정 투표 집계", () => {
  it("V1 평일은 캘린더와 현황 모두 날짜별 인원으로 센다", () => {
    const poll = makePoll();
    // 평일 시각은 고정이라 저장된 hours가 달라도(시각을 바꾸기 전 응답) 날짜로 묶는다
    const responses = [
      vote("minji", [
        { date: THU.date, hours: [21] },
        { date: FRI.date, hours: [22] },
      ]),
      vote("junho", [{ date: THU.date, hours: [22] }]),
    ];

    expect(calendarCounts(responses, [THU, FRI], poll)).toEqual({
      [THU.date]: 2,
      [FRI.date]: 1,
    });
    expect(
      summarize(computeVoteTally(responses, [THU, FRI], poll, {})),
    ).toEqual([
      { slot: "5일 22:00", count: 2, voters: ["minji", "junho"] },
      { slot: "6일 22:00", count: 1, voters: ["minji"] },
    ]);
  });

  it("V2 주말은 현황에서 날짜×시간별 인원으로 센다", () => {
    const responses = [
      vote("minji", [{ date: SAT.date, hours: [14, 20] }]),
      vote("junho", [{ date: SAT.date, hours: [20] }]),
    ];

    expect(
      summarize(computeVoteTally(responses, [SAT], makePoll(), {})),
    ).toEqual([
      { slot: "7일 20:00", count: 2, voters: ["minji", "junho"] },
      { slot: "7일 14:00", count: 1, voters: ["minji"] },
    ]);
  });

  it("V3 한 사람이 같은 날 여러 시간을 고르면 캘린더에는 1명, 현황에는 시간마다 1명씩이다", () => {
    const poll = makePoll();
    const responses = [
      vote("minji", [{ date: SAT.date, hours: [14, 15, 16] }]),
    ];

    expect(calendarCounts(responses, [SAT], poll)).toEqual({ [SAT.date]: 1 });
    expect(summarize(computeVoteTally(responses, [SAT], poll, {}))).toEqual([
      { slot: "7일 14:00", count: 1, voters: ["minji"] },
      { slot: "7일 15:00", count: 1, voters: ["minji"] },
      { slot: "7일 16:00", count: 1, voters: ["minji"] },
    ]);
  });

  it("V4 오프라인 투표는 평일도 현황에서 날짜×시간별로 센다", () => {
    const responses = [
      vote("minji", [{ date: THU.date, hours: [14, 20] }]),
      vote("junho", [{ date: THU.date, hours: [20] }]),
    ];

    expect(
      summarize(computeVoteTally(responses, [THU], makePoll("offline"), {})),
    ).toEqual([
      { slot: "5일 20:00", count: 2, voters: ["minji", "junho"] },
      { slot: "5일 14:00", count: 1, voters: ["minji"] },
    ]);
  });

  it("V5 현황은 날짜 순서와 상관없이 득표가 많은 순으로 놓는다", () => {
    const responses = [
      vote("minji", [
        { date: THU.date, hours: [22] },
        { date: FRI.date, hours: [22] },
        { date: SAT.date, hours: [20] },
      ]),
      vote("junho", [
        { date: FRI.date, hours: [22] },
        { date: SAT.date, hours: [20] },
      ]),
      vote("seoyeon", [{ date: SAT.date, hours: [20] }]),
    ];

    const tally = computeVoteTally(responses, [THU, FRI, SAT], makePoll(), {});

    expect(tally.map((item) => [item.date, item.count])).toEqual([
      [SAT.date, 3],
      [FRI.date, 2],
      [THU.date, 1],
    ]);
  });

  it("V6 참여 불가로 저장하면 고른 날짜가 남지 않아 집계에 잡히지 않는다", async () => {
    upsert.mockResolvedValue({ error: null });

    await upsertVoteResponse(
      "poll",
      "minji",
      new Set([THU.date, SAT.date]),
      { [SAT.date]: new Set([20]) },
      [THU, SAT],
      makePoll(),
      true,
    );

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ selected_dates: [], cannot_attend: true }),
      expect.anything(),
    );
  });

  it("V7 시간을 고르는 날의 캘린더는 하나라도 고른 사람 수를 중복 없이 센다", () => {
    // 가장 많이 겹친 시간대는 2명, 고른 시간을 모두 더하면 5, 사람은 3명
    const weekend = [
      vote("minji", [{ date: SAT.date, hours: [14, 15] }]),
      vote("junho", [{ date: SAT.date, hours: [20] }]),
      vote("seoyeon", [{ date: SAT.date, hours: [15, 20] }]),
    ];
    // 오프라인 투표는 평일도 시간을 고른다
    const offline = [
      vote("minji", [{ date: THU.date, hours: [14] }]),
      vote("junho", [{ date: THU.date, hours: [20] }]),
    ];

    expect(calendarCounts(weekend, [SAT], makePoll())).toEqual({
      [SAT.date]: 3,
    });
    expect(calendarCounts(offline, [THU], makePoll("offline"))).toEqual({
      [THU.date]: 2,
    });
  });
});

describe("달을 넘는 일정 투표", () => {
  it("V29 달이 다른 같은 일자의 캘린더 인원과 득표를 따로 센다", () => {
    const poll = {
      ...makePoll("offline"),
      date_from: "2026-12-05",
      date_to: "2027-01-05",
      dates: ["2026-12-05", "2027-01-05"],
      year: 2026,
      month: 12,
    };
    const dates = buildVoteDates(poll.date_from, poll.date_to, poll.dates);
    const responses = [
      vote("minji", [{ date: "2026-12-05", hours: [14] }]),
      vote("junho", [{ date: "2027-01-05", hours: [20] }]),
      vote("seoyeon", [{ date: "2027-01-05", hours: [20] }]),
    ];

    expect(
      computeVoteTally(responses, dates, poll, {}).map((item) => ({
        date: item.date,
        time: item.time,
        voters: item.voters.map((voter) => voter.memberId),
      })),
    ).toEqual([
      { date: "2027-01-05", time: "20:00", voters: ["junho", "seoyeon"] },
      { date: "2026-12-05", time: "14:00", voters: ["minji"] },
    ]);
    expect(calendarCounts(responses, dates, poll)).toEqual({
      "2026-12-05": 1,
      "2027-01-05": 2,
    });
  });

  it("V29 같은 일자의 새 응답은 날짜 전체로 저장하고 기존 응답은 처음 후보에만 복원한다", async () => {
    const poll = {
      ...makePoll("offline"),
      date_from: "2026-12-05",
      date_to: "2027-01-05",
    };
    const dates = buildVoteDates(poll.date_from, poll.date_to);
    const december = "2026-12-05";
    const january = "2027-01-05";
    const selected = [
      { date: december, hours: [14] },
      { date: january, hours: [20] },
    ];
    upsert.mockResolvedValue({ error: null });
    await upsertVoteResponse(
      poll.id,
      "minji",
      new Set([december, january]),
      { [december]: new Set([14]), [january]: new Set([20]) },
      dates,
      poll,
    );
    expect(upsert).toHaveBeenLastCalledWith(
      expect.objectContaining({ selected_dates: selected }),
      expect.anything(),
    );

    readResponses.mockResolvedValue({
      data: [
        vote("minji", selected),
        {
          ...vote("junho", []),
          selected_dates: [{ date: 5, hours: [14, 99] }],
        },
      ],
    });
    const responses = await getVoteResponses(poll.id, dates);
    expect(responses.map((response) => response.selected_dates)).toEqual([
      selected,
      [{ date: december, hours: [14] }],
    ]);
  });

  it("V30 잘못된 후보 날짜와 범위는 캘린더에 들어가지 않는다", () => {
    expect(buildVoteDates("invalid", "2026-03-07")).toEqual([]);
    expect(
      buildVoteDates("2026-03-05", "2026-03-07", [
        "invalid",
        "2026-02-30",
        THU.date,
        THU.date,
      ]),
    ).toEqual([THU]);
  });

  it("V30 확정한 날짜와 시각이 비정상이면 NaN 레이블을 숨긴다", () => {
    const poll = {
      ...makePoll(),
      status: "confirmed" as const,
      confirmed_date: "invalid",
      confirmed_time: "NaN:00",
    };
    const html = renderToStaticMarkup(
      <VoteResult
        poll={poll}
        confirmedTallyItem={undefined}
        memberNicknames={{}}
        isAdmin={false}
        onCreateNext={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />,
    );

    expect(html).toContain("일정 확정");
    expect(html).not.toContain("NaN");
  });
});
