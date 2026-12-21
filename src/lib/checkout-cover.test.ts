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

  it("사진 없이도 20개 이상이고 낮은 자리에는 짧은 조각만 놓는다", () => {
    const pieces = coverPieces(
      {
        months: [5],
        numbers: ["1편"],
        quotes: ["회고 한 줄"],
        words: [],
        topics: ["주제"],
        shelves: [],
      },
      [],
    );
    expect(pieces.length).toBeGreaterThanOrEqual(20);
    const slots = [
      { width: 200, height: 100 },
      { width: 200, height: 45 },
    ];
    expect(fitCoverPieces(pieces, slots)[1]?.kind).toMatch(/month|word|number/);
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
