// 프로필 받은 댓글의 합격 기준 (docs/acceptance.md V35)
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  commentPreview,
  fetchReceivedComments,
  receivedCommentPath,
} from "./received-comments";

const calls = vi.hoisted(() => ({
  chain: [] as { method: string; args: unknown[] }[],
  result: { data: [] as unknown, error: null as { message: string } | null },
}));

vi.mock("./supabase", () => {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "neq", "order", "limit"]) {
    builder[method] = (...args: unknown[]) => {
      calls.chain.push({ method, args });
      return builder;
    };
  }
  builder.overrideTypes = () => Promise.resolve(calls.result);
  return { supabase: { from: () => builder } };
});

beforeEach(() => {
  calls.chain = [];
  calls.result = { data: [], error: null };
});

describe("프로필: 받은 댓글", () => {
  it("V35 내 글에 달린 다른 사람의 댓글만 최신순 3개를 한 번에 불러온다", async () => {
    await fetchReceivedComments("me");
    const find = (method: string) =>
      calls.chain.filter((call) => call.method === method);

    // 내 글만: 글을 안쪽 조인으로 묶고 글쓴이가 나인 것으로 거른다
    expect(String(find("select")[0]!.args[0])).toContain(
      "checkin_retrospectives!inner",
    );
    expect(find("eq")[0]!.args).toEqual([
      "checkin_retrospectives.member_id",
      "me",
    ]);
    // 내가 내 글에 단 댓글은 뺀다
    expect(find("neq")[0]!.args).toEqual(["member_id", "me"]);
    expect(find("order")[0]!.args).toEqual([
      "created_at",
      { ascending: false },
    ]);
    expect(find("limit")[0]!.args).toEqual([3]);
    // 요청은 한 번
    expect(find("select")).toHaveLength(1);
  });

  it("V35 불러오기가 실패하면 오류를 던진다", async () => {
    calls.result = { data: null, error: { message: "boom" } };
    await expect(fetchReceivedComments("me")).rejects.toThrow("boom");
  });

  it("V35 댓글 첫 줄만 미리 보여 주고 앞쪽 빈 줄과 공백은 건너뛴다", () => {
    expect(commentPreview("첫 줄\n둘째 줄")).toBe("첫 줄");
    expect(commentPreview("\n\n  안녕하세요  \n다음")).toBe("안녕하세요");
    expect(commentPreview("   ")).toBe("");
  });

  it("V35 누르면 그 글의 모임 달 주소에서 그 댓글 위치(#comment-id)로 간다", () => {
    expect(receivedCommentPath("2026-11", "r1", "c1")).toBe(
      "/2026/12/r1#comment-c1",
    );
    // 모임 달을 알 수 없는 세션이면 기록 첫 화면
    expect(receivedCommentPath("", "r1", "c1")).toBe("/");
  });
});
