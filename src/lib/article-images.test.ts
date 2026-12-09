// 새 글 등록 직후의 이미지 치환 저장 (docs/acceptance.md E20)
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveUploadedImages } from "./article-images";

// update(payload).eq("id", …) 뒤에 .eq("updated_at", …) 또는 .is("updated_at", null) 이 이어진다
const calls = vi.hoisted(() => ({
  payload: null as Record<string, unknown> | null,
  filters: [] as [string, string, unknown][],
}));
vi.mock("./supabase", () => {
  const builder = {
    eq: (column: string, value: unknown) => {
      calls.filters.push(["eq", column, value]);
      return builder;
    },
    is: (column: string, value: unknown) => {
      calls.filters.push(["is", column, value]);
      return builder;
    },
    then: (resolve: (v: unknown) => void) => resolve({ error: null }),
  };
  return {
    supabase: {
      from: () => ({
        update: (payload: Record<string, unknown>) => {
          calls.payload = payload;
          return builder;
        },
      }),
    },
  };
});

const article = {
  id: "post",
  updated_at: "2026-11-01T00:00:00.123456+00:00",
  content_html: '<p><img src="https://o.test/a.png"></p>',
  content_markdown: "![a](https://o.test/a.png)",
};
const urls = new Map([["https://o.test/a.png", "https://s.test/a.png"]]);

describe("E20 최초 등록의 이미지 치환 저장", () => {
  beforeEach(() => {
    calls.payload = null;
    calls.filters = [];
  });

  it("E20 등록 때 받은 갱신 시각이 그대로일 때만 저장한다", async () => {
    await saveUploadedImages(article, urls);
    expect(calls.filters).toEqual([
      ["eq", "id", "post"],
      ["eq", "updated_at", "2026-11-01T00:00:00.123456+00:00"],
    ]);
  });

  it("E20 갱신 시각이 NULL 이면 NULL 과 일치할 때만 저장한다", async () => {
    await saveUploadedImages({ ...article, updated_at: null }, urls);
    expect(calls.filters).toContainEqual(["is", "updated_at", null]);
  });

  it("E20 두 형식의 이미지 주소를 바꾸고 갱신 시각도 새로 찍는다", async () => {
    await saveUploadedImages(article, urls);
    expect(calls.payload?.content_html).toBe(
      '<p><img src="https://s.test/a.png"></p>',
    );
    expect(calls.payload?.content_markdown).toBe("![a](https://s.test/a.png)");
    expect(calls.payload?.updated_at).not.toBe(article.updated_at);
  });
});
