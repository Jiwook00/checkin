// 글 목록은 본문 없이, 본문은 글을 열 때, 뒤에서 미리 (docs/acceptance.md P8~P10·P14~P16, #278·#282)
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  canPrefetchRetrospectiveBody,
  createRetrospectiveBodyCache,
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

const body = (id: string) => ({
  id,
  content_html: `<p>${id}</p>`,
  content_markdown: id,
});

describe("본문 미리 받기 캐시", () => {
  const setSaveData = (saveData: boolean | undefined) =>
    Object.defineProperty(navigator, "connection", {
      value: saveData === undefined ? undefined : { saveData },
      configurable: true,
    });

  beforeEach(() => setSaveData(undefined));

  const makeCache = (watched: string | null = "a1") => {
    const cache = createRetrospectiveBodyCache();
    const notified = vi.fn();
    cache.subscribe(notified);
    cache.watch(watched);
    return { cache, notified };
  };

  it("P14 같은 글을 거듭 받으려 해도 본문 요청은 한 번이다", async () => {
    calls.result = { data: body("a1"), error: null };
    const { cache } = makeCache();
    await Promise.all([cache.prefetch("a1"), cache.prefetch("a1")]);
    await cache.load("a1");
    expect(selected()).toHaveLength(1);
    expect(cache.get("a1")).toEqual(body("a1"));
  });

  it("P14 미리 받는 중에 글을 열어도 같은 요청을 쓰고 끝나면 알린다", async () => {
    calls.result = { data: body("a1"), error: null };
    const { cache, notified } = makeCache();
    const prefetching = cache.prefetch("a1");
    const loading = cache.load("a1");
    expect(cache.get("a1")).toBeUndefined();
    await Promise.all([prefetching, loading]);
    expect(selected()).toHaveLength(1);
    expect(cache.get("a1")).toEqual(body("a1"));
    expect(notified).toHaveBeenCalledTimes(1);
  });

  it("P14 미리 받기가 실패해도 오류로 보이지 않고 글을 열면 다시 받는다", async () => {
    calls.result = { data: null, error: { message: "boom" } };
    const { cache, notified } = makeCache();
    await cache.prefetch("a1");
    expect(cache.get("a1")).toBeUndefined();
    expect(notified).not.toHaveBeenCalled();

    calls.result = { data: body("a1"), error: null };
    await cache.load("a1");
    expect(selected()).toHaveLength(2);
    expect(cache.get("a1")).toEqual(body("a1"));
  });

  it("P14 글을 열어서 실패하면 오류로 보이고 다시 시도할 수 있다", async () => {
    calls.result = { data: null, error: { message: "boom" } };
    const { cache } = makeCache();
    await cache.load("a1");
    expect(cache.get("a1")).toBe("error");
    calls.result = { data: body("a1"), error: null };
    await cache.load("a1");
    expect(cache.get("a1")).toEqual(body("a1"));
  });

  it("P14 읽는 글이 아닌 글은 알리지 않아 읽는 화면이 다시 그려지지 않는다", async () => {
    calls.result = { data: body("a2"), error: null };
    const { cache, notified } = makeCache("a1");
    await cache.prefetch("a2");
    expect(notified).not.toHaveBeenCalled();

    // 미리 받아 둔 글을 열면 요청 없이 바로 본문이 보인다
    cache.watch("a2");
    expect(cache.get("a2")).toEqual(body("a2"));
    await cache.load("a2");
    expect(selected()).toHaveLength(1);
  });

  it("P15 데이터 절약 모드에서는 미리 받지 않는다", async () => {
    setSaveData(true);
    expect(canPrefetchRetrospectiveBody()).toBe(false);
    const { cache } = makeCache();
    await cache.prefetch("a1");
    expect(selected()).toEqual([]);
    setSaveData(false);
    expect(canPrefetchRetrospectiveBody()).toBe(true);
  });

  it("P16 지우거나 고친 글은 받아 둔 본문을 버리고 다시 받는다", async () => {
    calls.result = { data: body("a1"), error: null };
    const { cache, notified } = makeCache();
    await cache.load("a1");
    notified.mockClear();
    cache.remove("a1");
    expect(cache.get("a1")).toBeUndefined();
    expect(notified).toHaveBeenCalledTimes(1);
    await cache.load("a1");
    expect(selected()).toHaveLength(2);

    cache.clear();
    expect(cache.get("a1")).toBeUndefined();
    await cache.prefetch("a1");
    expect(selected()).toHaveLength(3);
  });

  it("P16 원문을 다시 가져오면 받아 둔 본문을 새 본문으로 바꾼다", () => {
    const { cache } = makeCache();
    cache.replace({ ...body("a1"), content_markdown: "새 본문" });
    expect(cache.get("a1")).toMatchObject({ content_markdown: "새 본문" });
  });
});
