// 새 일정 투표 만들기의 합격 기준 (docs/acceptance.md V29)
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPoll, type CreatePollData } from "./vote";

// 기존 투표를 닫는 update 는 새 투표 삽입과 한 트랜잭션이어야 한다.
// 클라이언트가 from(...).update 를 따로 부르면 삽입이 실패해도 기존 투표가 닫힌 채 남는다.
const calls = vi.hoisted(() => ({
  fromUpdate: [] as unknown[],
  rpc: [] as { name: string; args: unknown }[],
  rpcResult: {
    data: null as unknown,
    error: null as { message: string } | null,
  },
}));
vi.mock("./supabase", () => ({
  supabase: {
    from: () => ({
      update: (values: unknown) => {
        calls.fromUpdate.push(values);
        return { in: () => Promise.resolve({ data: null, error: null }) };
      },
      insert: () => ({
        select: () => ({
          single: () =>
            Promise.resolve({ data: null, error: { message: "insert 실패" } }),
        }),
      }),
    }),
    rpc: (name: string, args: unknown) => {
      calls.rpc.push({ name, args });
      return {
        single: () => ({
          overrideTypes: () => Promise.resolve(calls.rpcResult),
        }),
      };
    },
  },
}));

const input: CreatePollData = {
  type: "online",
  location: null,
  date_from: "2026-12-01",
  date_to: "2026-12-10",
  dates: null,
  time_weekday: "21:00",
  time_start: "10:00",
  time_end: "22:00",
  vote_deadline: null,
};

beforeEach(() => {
  calls.fromUpdate.length = 0;
  calls.rpc.length = 0;
  Object.assign(calls.rpcResult, { data: null, error: null });
});

describe("V29 새 일정 투표 만들기", () => {
  it("V29 새 투표 삽입이 실패해도 기존 투표를 따로 닫지 않는다", async () => {
    Object.assign(calls.rpcResult, { error: { message: "insert 실패" } });
    const result = await createPoll(input);
    expect(result).toEqual({ poll: null, error: "insert 실패" });
    expect(calls.fromUpdate).toEqual([]);
  });

  it("V29 닫기와 삽입을 DB 함수 한 번으로 요청한다", async () => {
    const poll = { id: "new", status: "open" };
    Object.assign(calls.rpcResult, { data: poll });
    const result = await createPoll(input);
    expect(result).toEqual({ poll, error: null });
    expect(calls.rpc.map((c) => c.name)).toEqual(["checkin_create_vote_poll"]);
    expect(calls.fromUpdate).toEqual([]);
  });

  it("V29 시작 날짜가 올바르지 않으면 DB를 부르지 않는다", async () => {
    const result = await createPoll({ ...input, date_from: "아무말" });
    expect(result.poll).toBeNull();
    expect(calls.rpc).toEqual([]);
  });
});
