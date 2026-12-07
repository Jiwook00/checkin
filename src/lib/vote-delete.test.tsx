// 일정 삭제의 합격 기준 (docs/acceptance.md V8·V9)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import VoteResult from "../components/vote/VoteResult";
import type { VotePoll } from "../types";
import { deletePoll } from "./vote";

// delete().eq() 는 바로 await 할 수도 있고 .select() 를 붙일 수도 있다
const result = vi.hoisted(() => ({
  data: null as { id: string }[] | null,
  error: null as { message: string } | null,
}));
vi.mock("./supabase", () => ({
  supabase: {
    from: () => ({
      delete: () => ({
        eq: () => ({ select: () => Promise.resolve(result) }),
      }),
    }),
  },
}));

describe("V8 일정 삭제 결과", () => {
  it("V8 지운 행이 없으면 실패로 돌려준다", async () => {
    Object.assign(result, { data: [], error: null });
    expect((await deletePoll("poll")).error).not.toBeNull();
  });

  it("V8 한 행을 지우면 성공이다", async () => {
    Object.assign(result, { data: [{ id: "poll" }], error: null });
    expect(await deletePoll("poll")).toEqual({ error: null });
  });

  it("V8 DB 오류는 그대로 돌려준다", async () => {
    Object.assign(result, { data: null, error: { message: "boom" } });
    expect(await deletePoll("poll")).toEqual({ error: "boom" });
  });
});

describe("V9 확정 화면의 삭제 버튼", () => {
  const poll: VotePoll = {
    id: "poll",
    type: "online",
    location: null,
    date_from: "2026-12-09",
    date_to: "2026-12-09",
    dates: null,
    time_weekday: "21:00",
    time_start: "10:00",
    time_end: "22:00",
    vote_deadline: null,
    session: "2026-12",
    year: 2026,
    month: 12,
    status: "confirmed",
    confirmed_date: "2026-12-09",
    confirmed_time: "21:00",
    meeting_url: null,
    meeting_password: null,
    discord_event_id: null,
    discord_event_error: null,
    discord_event_synced_at: null,
    created_at: "",
    updated_at: "",
  };
  const render = (isAdmin: boolean) =>
    renderToStaticMarkup(
      <VoteResult
        poll={poll}
        confirmedDay={9}
        confirmedDateInfo={undefined}
        confirmedTallyItem={undefined}
        memberNicknames={{}}
        isAdmin={isAdmin}
        onCreateNext={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />,
    );

  it("V9 일반 멤버에게는 삭제 버튼이 없다", () => {
    expect(render(false)).not.toContain("일정 삭제");
  });

  it("V9 관리자에게는 삭제 버튼이 있다", () => {
    expect(render(true)).toContain("일정 삭제");
  });
});
