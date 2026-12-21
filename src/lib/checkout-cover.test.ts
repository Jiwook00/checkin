import { describe, expect, it } from "vitest";
import { getArticleAvatar } from "./avatar";
import { coverPieces, fitCoverPieces, getCheckoutFace } from "./checkout-cover";
import { inspectPhoto } from "../../scripts/year-review/cover-photos.ts";

describe("#368", () => {
  it("글 없는 달은 비어 있고 글의 얼굴은 앱과 같은 규칙을 따른다", () => {
    const gray = getArticleAvatar(null);
    const custom = { ...gray, mouth: "smile" } as const;
    expect(getCheckoutFace(null)).toBeNull();
    expect(getCheckoutFace({ avatar: null })).toEqual(gray);
    expect(getCheckoutFace({ avatar: custom })).toBe(custom);
  });

  it("V104 조각은 되풀이하지 않고, 모자라면 자리를 비워 둔다", () => {
    const pieces = coverPieces(
      {
        months: [1, 6],
        numbers: ["2편"],
        quotes: ["회고 한 줄", "회고 한 줄"],
        words: [],
        topics: ["주제"],
        shelves: [],
      },
      [],
    );
    const keys = pieces.map((p) => JSON.stringify(p));
    expect(new Set(keys).size).toBe(keys.length);
    expect(pieces.filter((p) => p.kind === "month")).toHaveLength(2);
    const slots = Array.from({ length: 8 }, () => ({ width: 120, height: 90 }));
    const placed = fitCoverPieces(pieces, slots);
    expect(placed.filter(Boolean)).toHaveLength(pieces.length);
    expect(placed.some((p) => p === null)).toBe(true);
  });

  it("V105 그 사람 데이터의 여러 조각(숫자·말·주제·이야기·서랍)이 달보다 앞서 섞인다", () => {
    const pieces = coverPieces(
      {
        months: [1, 2, 3, 4, 5, 6, 7, 8],
        numbers: ["3편", { text: "1,200자" }],
        quotes: ["한 줄 하나", "한 줄 둘"],
        words: ["물주기"],
        topics: ["화분 고르기"],
        shelves: [{ text: "된장국", label: "점심" }],
        stories: ["이어진 이야기"],
      },
      [],
    );
    const kinds = new Set(pieces.map((p) => p.kind));
    for (const kind of ["quote", "number", "word", "topic", "story", "shelf"])
      expect(kinds).toContain(kind);
    expect(pieces.slice(0, 5).filter((p) => p.kind === "month")).toHaveLength(
      0,
    );
  });

  it("V107 조각이 모자라면 제목 위·아래에 고르게 나눠 놓는다", () => {
    const pieces = coverPieces(
      {
        months: [8, 9],
        numbers: ["4편", "212자"],
        quotes: ["한 줄 하나", "한 줄 둘", "한 줄 셋", "한 줄 넷"],
        words: [],
        topics: [],
        shelves: [],
      },
      [],
    );
    const slots = Array.from({ length: 12 }, (_, i) => ({
      width: 120,
      height: 90,
      y: 40 + i * 70,
    }));
    const placed = fitCoverPieces(pieces, slots);
    const top = placed.slice(0, 6).filter(Boolean).length;
    const bottom = placed.slice(6).filter(Boolean).length;
    expect(top + bottom).toBe(pieces.length);
    expect(Math.abs(top - bottom)).toBeLessThanOrEqual(1);
  });

  it("큰 사진은 두 장만 지정하고 작은 사진까지 여덟 장으로 제한한다", () => {
    const pieces = coverPieces(
      {
        months: [5],
        numbers: [],
        quotes: [],
        words: [],
        topics: [],
        shelves: [],
      },
      Array.from({ length: 10 }, (_, i) => ({
        src: `${i}.jpg`,
        size: i === 0 ? "small" : "use",
      })),
    );
    const photos = pieces.filter((piece) => piece.kind === "photo");
    expect(photos).toHaveLength(8);
    expect(photos.filter((photo) => photo.size === "large")).toHaveLength(2);
    expect(photos[0]?.size).toBe("small");
    expect(
      fitCoverPieces(pieces, [
        { width: 40, height: 80 },
        { width: 180, height: 100 },
        { width: 70, height: 60 },
      ])[1],
    ).toMatchObject({ kind: "photo", size: "large" });
  });

  it("만료된 사진은 원문의 같은 이미지 주소로 재시도한다", async () => {
    const seen: string[] = [];
    const result = await inspectPhoto(
      "https://images.example/photo?old",
      async (url) => {
        seen.push(String(url));
        return seen.length === 1
          ? new Response(null, { status: 410 })
          : new Response("image", {
              headers: { "content-type": "image/heic" },
            });
      },
      async () => "https://images.example/photo?new",
      async () => ({ width: 800, height: 600 }),
    );
    expect(result).toEqual({ refreshed: true });
    expect(seen).toEqual([
      "https://images.example/photo?old",
      "https://images.example/photo?new",
    ]);
  });

  it.each([
    [404, "image/jpeg", 800, 600, "HTTP 404"],
    [200, "text/html", 800, 600, "이미지 응답 아님"],
    [200, "image/png", 120, 140, "짧은 변 240px 미만"],
    [200, "image/jpeg", 1600, 300, "가로세로 비 3:1 초과"],
    [200, "image/jpeg", 0, 0, "이미지 디코딩 실패"],
  ] as const)(
    "사진 검사에서 제외 사유를 남긴다 (%s, %s, %s×%s)",
    async (status, mime, width, height, reason) => {
      expect(
        await inspectPhoto(
          "https://images.example/photo",
          async () =>
            new Response("data", { status, headers: { "content-type": mime } }),
          async () => null,
          async () => (width ? { width, height } : null),
        ),
      ).toEqual({ reason });
    },
  );
});
