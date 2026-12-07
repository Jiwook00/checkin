// 일정 투표 집계의 합격 기준 (docs/acceptance.md V 항목)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import VoteCalendar from "../components/vote/VoteCalendar";
import type {
  DateInfo,
  TallyItem,
  VoteDateSelection,
  VotePoll,
  VoteResponse,
} from "../types";
import { upsertVoteResponse } from "./vote";
import {
  computeHourGridVotes,
  computeVoteTally,
  computeWeekdayVotes,
} from "./vote-tally";

const upsert = vi.hoisted(() => vi.fn());
vi.mock("./supabase", () => ({
  supabase: { from: () => ({ upsert }) },
}));

// 2026년 3월: 5일(목)·6일(금)은 평일, 7일(토)은 주말
const THU: DateInfo = { date: 5, dayName: "목", isWeekend: false };
const FRI: DateInfo = { date: 6, dayName: "금", isWeekend: false };
const SAT: DateInfo = { date: 7, dayName: "토", isWeekend: true };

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
): Record<number, number> {
  const html = renderToStaticMarkup(
    <VoteCalendar
      poll={poll}
      dates={dates}
      calendarRows={[[1, 2, 3, 4, 5, 6, 7]]}
      selectedDates={new Set()}
      activeDate={null}
      allWeekdayVotes={computeWeekdayVotes(responses, dates, poll.type)}
      allHourGridVotes={computeHourGridVotes(responses, dates, poll.type)}
      maxVoteCount={0}
      dateLabel=""
      monthKO=""
      onToggleDate={() => {}}
    />,
  );

  const counts: Record<number, number> = {};
  for (const [, cell] of html.matchAll(/<button[^>]*>(.*?)<\/button>/g)) {
    if (cell === undefined) continue;
    const day = /^<span>(\d+)<\/span>/.exec(cell)?.[1];
    const count = />(\d+)명</.exec(cell)?.[1];
    if (day && count) counts[Number(day)] = Number(count);
  }
  return counts;
}

/** 현황 항목을 "일 시각 → 투표한 사람"으로 줄여 순서까지 비교한다 */
function summarize(tally: TallyItem[]) {
  return tally.map((item) => ({
    slot: `${item.date}일 ${item.time}`,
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
        { date: 5, hours: [21] },
        { date: 6, hours: [22] },
      ]),
      vote("junho", [{ date: 5, hours: [22] }]),
    ];

    expect(calendarCounts(responses, [THU, FRI], poll)).toEqual({ 5: 2, 6: 1 });
    expect(
      summarize(computeVoteTally(responses, [THU, FRI], poll, {})),
    ).toEqual([
      { slot: "5일 22:00", count: 2, voters: ["minji", "junho"] },
      { slot: "6일 22:00", count: 1, voters: ["minji"] },
    ]);
  });

  it("V2 주말은 현황에서 날짜×시간별 인원으로 센다", () => {
    const responses = [
      vote("minji", [{ date: 7, hours: [14, 20] }]),
      vote("junho", [{ date: 7, hours: [20] }]),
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
    const responses = [vote("minji", [{ date: 7, hours: [14, 15, 16] }])];

    expect(calendarCounts(responses, [SAT], poll)).toEqual({ 7: 1 });
    expect(summarize(computeVoteTally(responses, [SAT], poll, {}))).toEqual([
      { slot: "7일 14:00", count: 1, voters: ["minji"] },
      { slot: "7일 15:00", count: 1, voters: ["minji"] },
      { slot: "7일 16:00", count: 1, voters: ["minji"] },
    ]);
  });

  it("V4 오프라인 투표는 평일도 현황에서 날짜×시간별로 센다", () => {
    const responses = [
      vote("minji", [{ date: 5, hours: [14, 20] }]),
      vote("junho", [{ date: 5, hours: [20] }]),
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
        { date: 5, hours: [22] },
        { date: 6, hours: [22] },
        { date: 7, hours: [20] },
      ]),
      vote("junho", [
        { date: 6, hours: [22] },
        { date: 7, hours: [20] },
      ]),
      vote("seoyeon", [{ date: 7, hours: [20] }]),
    ];

    const tally = computeVoteTally(responses, [THU, FRI, SAT], makePoll(), {});

    expect(tally.map((item) => [item.date, item.count])).toEqual([
      [7, 3],
      [6, 2],
      [5, 1],
    ]);
  });

  it("V6 참여 불가로 저장하면 고른 날짜가 남지 않아 집계에 잡히지 않는다", async () => {
    upsert.mockResolvedValue({ error: null });

    await upsertVoteResponse(
      "poll",
      "minji",
      new Set([5, 7]),
      { 7: new Set([20]) },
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
      vote("minji", [{ date: 7, hours: [14, 15] }]),
      vote("junho", [{ date: 7, hours: [20] }]),
      vote("seoyeon", [{ date: 7, hours: [15, 20] }]),
    ];
    // 오프라인 투표는 평일도 시간을 고른다
    const offline = [
      vote("minji", [{ date: 5, hours: [14] }]),
      vote("junho", [{ date: 5, hours: [20] }]),
    ];

    expect(calendarCounts(weekend, [SAT], makePoll())).toEqual({ 7: 3 });
    expect(calendarCounts(offline, [THU], makePoll("offline"))).toEqual({
      5: 2,
    });
  });
});
