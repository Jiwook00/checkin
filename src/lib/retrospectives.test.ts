// 글 목록은 본문 없이, 본문은 글을 열 때 (docs/acceptance.md P8·P9·P10, #278)
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteRetrospective,
  fetchRetrospectiveBody,
  fetchRetrospectiveList,
} from "./retrospectives";

const calls = vi.hoisted(() => ({
  chain: [] as { method: string; args: unknown[] }[],
  result: { data: [] as unknown, error: null as { message: string } | null },
}));

vi.mock("./supabase", () => {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "delete", "maybeSingle"]) {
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

const selected = () =>
  calls.chain
    .filter((call) => call.method === "select")
    .map((call) => String(call.args[0]));

describe("글 목록과 본문", () => {
  it("P8 글 목록 요청은 본문 두 칸 없이 미리보기와 작성자를 받는다", async () => {
    await fetchRetrospectiveList();
    const [columns] = selected();
    expect(columns).not.toContain("*");
    expect(columns).not.toContain("content_html");
    expect(columns).not.toContain("content_markdown");
    for (const column of [
      "id",
      "member_id",
      "title",
      "session",
      "avatar",
      "parse_status",
      "source_url",
      "preview",
      "checkin_members!member_id(nickname, avatar_url)",
    ])
      expect(columns).toContain(column);
  });

  it("P8 목록을 받지 못하면 오류를 던진다", async () => {
    calls.result = { data: null, error: { message: "boom" } };
    await expect(fetchRetrospectiveList()).rejects.toThrow("boom");
  });

  it("P9 글 본문은 그 글의 id로 본문 두 칸만 받는다", async () => {
    calls.result = {
      data: { id: "a1", content_html: "<p>x</p>", content_markdown: "x" },
      error: null,
    };
    const body = await fetchRetrospectiveBody("a1");
    expect(body).toEqual({
      id: "a1",
      content_html: "<p>x</p>",
      content_markdown: "x",
    });
    expect(selected()).toEqual(["id, content_html, content_markdown"]);
    expect(calls.chain).toContainEqual({ method: "eq", args: ["id", "a1"] });
  });

  it("P9 본문이 없거나 받지 못하면 오류를 던진다", async () => {
    calls.result = { data: null, error: null };
    await expect(fetchRetrospectiveBody("a1")).rejects.toThrow();
    calls.result = { data: null, error: { message: "boom" } };
    await expect(fetchRetrospectiveBody("a1")).rejects.toThrow("boom");
  });

  it("P10 글을 지우면 지운 글의 본문을 돌려받아 이미지 경로를 찾을 수 있다", async () => {
    calls.result = {
      data: [{ id: "a1", content_html: null, content_markdown: "![](u)" }],
      error: null,
    };
    const body = await deleteRetrospective("a1");
    expect(body.content_markdown).toBe("![](u)");
    expect(calls.chain.map((call) => call.method)).toEqual([
      "delete",
      "eq",
      "select",
    ]);
    expect(calls.chain).toContainEqual({ method: "eq", args: ["id", "a1"] });
    expect(selected()).toEqual(["id, content_html, content_markdown"]);
  });

  it("P10 지운 글이 없으면 오류를 던진다", async () => {
    calls.result = { data: [], error: null };
    await expect(deleteRetrospective("a1")).rejects.toThrow(
      "삭제한 글이 없어요.",
    );
  });
});
