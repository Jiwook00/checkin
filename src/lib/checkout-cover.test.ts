import { describe, expect, it } from "vitest";
import { getArticleAvatar } from "./avatar";
import { coverStrip, getCheckoutFace, pickCover } from "./checkout-cover";
import type { YearReviewPerson } from "./year-review";
import { inspectPhoto } from "../../scripts/year-review/cover-photos.ts";

function person({
  photos,
  line,
}: {
  photos: number;
  line?: string;
}): Pick<
  YearReviewPerson,
  "cover" | "coverLine" | "numbers" | "themes" | "lines"
> {
  return {
    cover: Array.from({ length: photos }, (_, i) => ({
      kind: "photo" as const,
      src: `p${i}.jpg`,
      size: "large" as const,
    })),
    coverLine: line,
    numbers: { posts: 12, chars: 12345, months: [1, 4, 6], meetings: 11 },
    themes: [
      {
        title: "식물",
        months: [4],
        quote: { month: 4, retroId: "r4", text: "물을 줬다" },
      },
    ],
    lines: [
      { month: 1, retroId: "r1", text: "씨앗을 심었다", source: "original" },
      { month: 6, retroId: "r6", text: "잎이 났다", source: "original" },
    ],
  };
}

describe("#368", () => {
  it("글 없는 달은 비어 있고 글의 얼굴은 앱과 같은 규칙을 따른다", () => {
    const gray = getArticleAvatar(null);
    const custom = { ...gray, mouth: "smile" } as const;
    expect(getCheckoutFace(null)).toBeNull();
    expect(getCheckoutFace({ avatar: null })).toEqual(gray);
    expect(getCheckoutFace({ avatar: custom })).toBe(custom);
  });

  it.each([
    [6, "full", 4],
    [4, "full", 4],
    [3, "mid", 3],
    [2, "mid", 2],
    [1, "one", 1],
    [0, "none", 0],
  ] as const)(
    "V104 사진 %i장이면 %s 틀이고 사진은 순서대로 %i장까지",
    (count, tier, used) => {
      const cover = pickCover(person({ photos: count }));
      expect(cover.tier).toBe(tier);
      expect(cover.photos).toEqual(
        Array.from({ length: used }, (_, i) => `p${i}.jpg`),
      );
    },
  );

  it("V104 글 조각이 섞인 예전 cover에서도 사진만 쓴다", () => {
    const cover = pickCover({
      ...person({ photos: 1 }),
      cover: [
        { kind: "quote", text: "예전 조각" },
        { kind: "photo", src: "a.jpg", size: "small" },
        { kind: "month", month: 3 },
      ],
    });
    expect(cover).toMatchObject({ tier: "one", photos: ["a.jpg"] });
  });

  it("V104 사진마다 초점(가로·세로 %)이 있으면 그 자리를, 없으면 가운데를 보인다", () => {
    const cover = pickCover({
      ...person({ photos: 0 }),
      cover: [
        { kind: "photo", src: "a.jpg", size: "large", focus: { x: 30, y: 15 } },
        { kind: "photo", src: "b.jpg", size: "large" },
      ],
    });
    expect(cover.positions).toEqual(["30% 15%", "50% 50%"]);
  });

  it("V105 숫자는 편·자·번 모임을 환산 없이 보인다", () => {
    expect(pickCover(person({ photos: 0 })).stats).toEqual([
      { value: "12", unit: "편" },
      { value: "12,345", unit: "자" },
      { value: "11", unit: "번 모임" },
    ]);
  });

  it("V105 글이 없는 멤버는 숫자와 한 줄 없이 제목만 남는다", () => {
    const cover = pickCover({
      ...person({ photos: 0, line: "요약" }),
      numbers: { posts: 0, chars: 0, months: [], meetings: 11 },
      themes: [],
      lines: [],
    });
    expect(cover).toMatchObject({ tier: "none", stats: [], line: null });
  });

  it('V106 coverLine이 있으면 그 문장과 "올해"를 쓴다', () => {
    expect(
      pickCover(person({ photos: 2, line: "  화분을 키운 해  " })).line,
    ).toEqual({
      text: "화분을 키운 해",
      label: "올해",
    });
  });

  it("V106 coverLine이 없으면 첫 주제의 대표 문장, 없으면 마지막 한 줄로 대신한다", () => {
    expect(pickCover(person({ photos: 2 })).line).toEqual({
      text: "물을 줬다",
      label: "4월",
      month: 4,
    });
    expect(pickCover({ ...person({ photos: 2 }), themes: [] }).line).toEqual({
      text: "잎이 났다",
      label: "6월",
      month: 6,
    });
    expect(
      pickCover({ ...person({ photos: 2 }), themes: [], lines: [] }).line,
    ).toBeNull();
  });

  it("V107 바닥 띠는 1~11월이고 쓴 달만 얼굴, 나머지는 빈 칸이다", () => {
    const gray = getArticleAvatar(null);
    const green = { ...gray, color: "green" } as const;
    const strip = coverStrip([2, 5], { 5: green });
    expect(strip).toHaveLength(11);
    expect(strip.map((face, i) => (face ? i + 1 : 0)).filter(Boolean)).toEqual([
      2, 5,
    ]);
    expect(strip[1]).toEqual(gray);
    expect(strip[4]).toBe(green);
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
