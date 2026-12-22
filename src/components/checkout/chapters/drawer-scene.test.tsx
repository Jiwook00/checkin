// V159 서랍 칸: 달을 모르는 칸(month 0)도 "0월" 없이 선반 색으로 그리고, 부제(sub)는 이름 옆에 작게 보인다.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DrawerScene } from "./ConnectionScenes";
import type { CheckoutConnectionData } from "./connection-data";

const item = (name: string, month: number, images: string[], sub?: string) => ({
  name,
  ...(sub ? { sub } : {}),
  meta: "",
  entry: {
    who: "나",
    retroId: month ? "r" : "",
    month,
    title: "",
    excerpt: "",
    images,
  },
});
const html = (items: ReturnType<typeof item>[], key = "restaurant") => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- 장이 읽는 칸만 채운 시험용 값
  const data = {
    person: { who: "나", overlap: [] },
    shelves: [{ key, title: "맛집", by: "", items }],
    questions: [],
  } as unknown as CheckoutConnectionData;
  return renderToStaticMarkup(<DrawerScene data={data} phase="play" />);
};

describe("V159 서랍 칸 표시", () => {
  const nine = Array.from({ length: 9 }, (_, i) =>
    item(`가게${i}`, i % 2 ? 0 : 3, i % 3 ? ["https://x/a.jpg"] : []),
  );

  it("V159 달을 모르는 칸에는 월 표기가 없다", () => {
    const out = html(nine);
    expect(out).not.toContain("0월");
    expect(out).toContain("3월");
  });

  it("V159 달을 모르는 텍스트 칸도 유효한 색 변수를 쓴다", () => {
    const out = html([item("가", 0, []), item("나", 0, []), item("다", 0, [])]);
    expect(out).not.toContain("month-0");
    expect(out).toMatch(/--mc:var\(--color-month-\d+\)/);
  });

  it("V159 9칸이 모두 그려진다", () => {
    expect(html(nine).match(/<li /g)).toHaveLength(9);
  });

  it("V159 부제가 있으면 이름 옆에 보인다", () => {
    const out = html([
      item("곡", 3, ["https://x/a.jpg"], "가수"),
      item("곡2", 3, []),
      item("곡3", 3, []),
    ]);
    expect(out).toContain("가수");
  });

  it("V159 노래 선반은 앨범 표지가 잘리지 않게 1:1로, 다른 선반은 3:2로 보인다", () => {
    const three = [1, 2, 3].map((n) => item(`곡${n}`, 3, ["https://x/a.jpg"]));
    const music = html(three, "music");
    expect(music).toContain("aspect-square");
    expect(music).not.toContain("aspect-[3/2]");
    expect(html(three)).toContain("aspect-[3/2]");
  });
});
