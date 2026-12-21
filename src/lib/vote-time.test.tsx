// 1월 오프라인 회고 시간 고르기의 합격 기준 (docs/acceptance.md V62~V66, #367)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import VoteTimePicker from "../components/vote/VoteTimePicker";
import type { VotePoll, VoteResponse } from "../types";
import { saveVoteHours } from "./vote";
import {
  applyDrag,
  hourCounts,
  hourRange,
  mergeHours,
  rangeLabel,
  splitVoters,
  TIME_PICK_DATE,
} from "./vote-time";

const { upsert, readMine } = vi.hoisted(() => ({
  upsert: vi.fn(),
  readMine: vi.fn(),
}));
vi.mock("./supabase", () => ({
  supabase: {
    from: () => ({
      upsert,
      select: () => ({
        eq: () => ({
          eq: () => ({ maybeSingle: () => ({ overrideTypes: readMine }) }),
        }),
      }),
    }),
  },
}));

const POLL: VotePoll = {
  id: "poll-1",
  type: "offline",
  location: null,
  time_start: "12:00:00",
  time_end: "17:00:00",
  time_weekday: null,
  date_from: "2027-01-02",
  date_to: "2027-01-16",
  dates: ["2027-01-02", "2027-01-09", "2027-01-16"],
  vote_deadline: null,
  session: "2027-01",
  year: 2027,
  month: 1,
  status: "open",
  confirmed_date: null,
  confirmed_time: null,
  meeting_url: null,
  meeting_password: null,
  discord_event_id: null,
  discord_event_error: null,
  discord_event_synced_at: null,
  created_at: "",
  updated_at: "",
};

function response(
  memberId: string,
  selected: { date: string; hours: number[] }[],
  cannot = false,
): VoteResponse {
  return {
    id: `r-${memberId}`,
    poll_id: "poll-1",
    member_id: memberId,
    selected_dates: selected,
    cannot_attend: cannot,
    created_at: "",
    updated_at: "",
  };
}

const MEMBERS = {
  a: { nickname: "대니", avatarUrl: "https://example.invalid/a.png" },
  b: { nickname: "케이트", avatarUrl: null },
  c: { nickname: "로니", avatarUrl: null },
};

describe("V62 시간 칸과 그어 고르기", () => {
  it("V62 날짜는 설정값 하나이고 칸은 투표의 시작~끝을 1시간 단위로 만든다", () => {
    expect(TIME_PICK_DATE).toBe("2027-01-16");
    expect(hourRange(POLL)).toEqual([12, 13, 14, 15, 16, 17]);
  });

  it("V62 처음 누른 칸이 꺼져 있으면 켜는 중이고, 건너뛴 칸도 같이 켠다", () => {
    const hours = hourRange(POLL);
    const on = applyDrag(new Set<number>(), true, 12, 15, hours);
    expect([...on].sort()).toEqual([12, 13, 14, 15]);
  });

  it("V62 켜져 있던 칸에서 시작하면 끄는 중이고, 거꾸로 그어도 사이 칸이 꺼진다", () => {
    const hours = hourRange(POLL);
    const off = applyDrag(new Set([12, 13, 14, 15, 16]), false, 16, 13, hours);
    expect([...off].sort()).toEqual([12]);
  });

  it("V62 시간 범위 밖 칸은 건드리지 않는다", () => {
    const hours = hourRange(POLL);
    expect(
      [...applyDrag(new Set<number>(), true, 10, 13, hours)].sort(),
    ).toEqual([12, 13]);
  });

  it("V62 고른 시간은 이어진 칸끼리 묶어 오후 시각으로 적는다", () => {
    expect(rangeLabel([])).toBe("아직 고른 시간이 없어요");
    expect(rangeLabel([13, 14, 15, 16])).toBe("오후 1시~4시");
    expect(rangeLabel([12, 14, 15])).toBe("오후 12시, 2시~3시");
  });
});

describe("V63 내 응답에서 그 날짜 hours만 바꾼다", () => {
  const others = [
    { date: "2027-01-02", hours: [12] },
    { date: "2027-01-09", hours: [13, 14] },
  ];

  it("V63 다른 날짜 항목은 그대로 두고 1/16만 바꾼다", () => {
    const merged = mergeHours(
      [...others, { date: TIME_PICK_DATE, hours: [12] }],
      TIME_PICK_DATE,
      [15, 13],
    );
    expect(merged).toEqual({
      selected_dates: [...others, { date: TIME_PICK_DATE, hours: [13, 15] }],
      cannot_attend: false,
    });
  });

  it("V63 응답이 없던 사람은 그 날짜 하나로 새 응답이 된다", () => {
    expect(mergeHours([], TIME_PICK_DATE, [14])).toEqual({
      selected_dates: [{ date: TIME_PICK_DATE, hours: [14] }],
      cannot_attend: false,
    });
  });

  it("V63 그 날짜를 모두 지우면 그 항목만 빼고, 남는 날짜가 없으면 못 가요가 된다", () => {
    expect(
      mergeHours(
        [...others, { date: TIME_PICK_DATE, hours: [12] }],
        TIME_PICK_DATE,
        [],
      ),
    ).toEqual({ selected_dates: others, cannot_attend: false });
    expect(
      mergeHours([{ date: TIME_PICK_DATE, hours: [12] }], TIME_PICK_DATE, []),
    ).toEqual({ selected_dates: [], cannot_attend: true });
  });

  it("V63 saveVoteHours는 내 응답 줄을 읽어 고치고 같은 줄로 upsert한다", async () => {
    upsert.mockResolvedValue({ error: null });
    readMine.mockResolvedValue({
      data: {
        ...response("a", [
          { date: "2027-01-09", hours: [13] },
          { date: TIME_PICK_DATE, hours: [12] },
        ]),
      },
      error: null,
    });
    const result = await saveVoteHours("poll-1", "a", TIME_PICK_DATE, [14, 15]);
    expect(result).toEqual({ error: null });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        poll_id: "poll-1",
        member_id: "a",
        selected_dates: [
          { date: "2027-01-09", hours: [13] },
          { date: TIME_PICK_DATE, hours: [14, 15] },
        ],
        cannot_attend: false,
      }),
      { onConflict: "poll_id,member_id" },
    );
  });

  it("V63 응답이 없으면 새로 만들고 읽기 오류는 보내지 않고 알린다", async () => {
    upsert.mockClear();
    readMine.mockResolvedValue({ data: null, error: null });
    upsert.mockResolvedValue({ error: null });
    await saveVoteHours("poll-1", "a", TIME_PICK_DATE, [12]);
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        selected_dates: [{ date: TIME_PICK_DATE, hours: [12] }],
      }),
      expect.anything(),
    );

    upsert.mockClear();
    readMine.mockResolvedValue({ data: null, error: { message: "boom" } });
    expect(await saveVoteHours("poll-1", "a", TIME_PICK_DATE, [12])).toEqual({
      error: "boom",
    });
    expect(upsert).not.toHaveBeenCalled();
  });
});

describe("V64 인원과 투표한 사람 줄", () => {
  const responses = [
    response("a", [{ date: TIME_PICK_DATE, hours: [12, 13] }]),
    response("b", [
      { date: "2027-01-09", hours: [13] },
      { date: TIME_PICK_DATE, hours: [13] },
    ]),
    response("c", [{ date: "2027-01-09", hours: [13] }]),
  ];

  it("V64 시간마다 그 시간을 고른 사람 수를 센다(다른 날 응답은 세지 않는다)", () => {
    expect(hourCounts(responses, TIME_PICK_DATE, [12, 13, 14])).toEqual({
      12: 1,
      13: 2,
      14: 0,
    });
  });

  it("V64 투표한 사람을 먼저, 아직 안 한 사람을 뒤에 두고 멤버 순서를 지킨다", () => {
    const { voted, pending } = splitVoters(
      ["c", "b", "a", "d"],
      responses,
      TIME_PICK_DATE,
    );
    expect(voted).toEqual(["b", "a"]);
    expect(pending).toEqual(["c", "d"]);
  });
});

describe("V65 화면 상태", () => {
  const base = {
    poll: POLL,
    date: TIME_PICK_DATE,
    memberId: "a",
    memberIds: ["a", "b", "c"],
    members: MEMBERS,
    onSend: async () => ({ error: null }),
  };
  const render = (props: Partial<Parameters<typeof VoteTimePicker>[0]>) =>
    renderToStaticMarkup(
      <VoteTimePicker {...base} responses={[]} {...props} />,
    );

  it("V65 날짜를 크게 '1월 16일 토요일'과 '날짜 확정'으로 보이고 칸은 6개다", () => {
    const html = render({});
    expect(html).toContain("1월 16일");
    expect(html).toContain("토요일");
    expect(html).toContain("날짜 확정");
    expect(html.match(/data-hour="/g)).toHaveLength(6);
    expect(html).toContain("시간 보내기");
  });

  it("V65 칸은 손짓이 페이지·장 넘김으로 번지지 않게 touch-action: none이고 장 틀은 무시 표시를 본다", () => {
    const html = render({});
    expect(html).toContain("touch-none");
    expect(html).toContain("data-gesture-ignore");
  });

  it("V65 이미 투표했으면 내 시간이 눌린 채 시작하고 '투표했어요'가 보인다", () => {
    const html = render({
      responses: [
        response("a", [
          { date: "2027-01-09", hours: [12] },
          { date: TIME_PICK_DATE, hours: [13, 14] },
        ]),
      ],
    });
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
    expect(html).toContain("투표했어요");
    expect(html).not.toContain("시간 보내기");
  });

  it("V65 투표한 사람 N명 · 아직 M명, 동그라미는 사진이 있어도 이름 첫 글자다", () => {
    const html = render({
      responses: [response("a", [{ date: TIME_PICK_DATE, hours: [13] }])],
    });
    expect(html).toContain("투표한 사람 1명");
    expect(html).toContain("아직 2명");
    expect(html).not.toContain("<img");
    expect(html).toContain(">대<");
  });

  it("V65 닫힌 투표는 고를 수 없고 내 시간만 보인다", () => {
    const html = render({
      poll: { ...POLL, status: "closed" },
      responses: [response("a", [{ date: TIME_PICK_DATE, hours: [13] }])],
    });
    expect(html.match(/<button[^>]*disabled/g)?.length).toBeGreaterThanOrEqual(
      6,
    );
    expect(html).not.toContain("시간 보내기");
    expect(html).not.toContain("전체 선택");
    expect(html).toContain('aria-pressed="true"');
  });

  it("V65 확정된 투표는 확정 시각을 크게 보여 준다", () => {
    const html = render({
      poll: { ...POLL, status: "confirmed", confirmed_time: "14:00:00" },
    });
    expect(html).toContain("오후 2시 확정");
  });
});
