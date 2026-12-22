// V151 목록 장은 항목이 많아도 차례로 나타난다 (#392). 6번째 이후가 한꺼번에 뜨던 문제를 지킨다.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AnswersScene, DrawerScene } from "./ConnectionScenes";
import type { CheckoutConnectionData } from "./connection-data";

const entry = (who: string, i: number) => ({
  who,
  retroId: `r${i}`,
  month: 3,
  images: [],
});

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- 장이 읽는 칸만 채운 시험용 값
const data = {
  person: { who: "나", overlap: [] },
  shelves: [
    {
      key: "s",
      title: "서랍",
      items: Array.from({ length: 12 }, (_, i) => ({
        name: `물건${i}`,
        entry: entry("나", i),
      })),
    },
  ],
  questions: [
    {
      month: 3,
      question: "질문",
      answers: Array.from({ length: 10 }, (_, i) => ({
        who: i === 0 ? "나" : `멤버${i}`,
        answer: `답${i}`,
        note: "",
        entry: entry(i === 0 ? "나" : `멤버${i}`, i),
      })),
    },
  ],
} as unknown as CheckoutConnectionData;

const delays = (html: string, tag: string) =>
  [...html.matchAll(new RegExp(`<${tag}[^>]*--d:(\\d+)ms`, "g"))].map((m) =>
    Number(m[1]),
  );

const strictlyIncreasing = (xs: number[]) =>
  xs.every((x, i) => i === 0 || x > xs[i - 1]!);

describe("V151 항목이 많아도 차례로 나타난다", () => {
  it("V151 서랍 카드 열두 장은 모두 다른 시각에 놓인다", () => {
    const d = delays(
      renderToStaticMarkup(<DrawerScene data={data} phase="play" />),
      "li",
    );
    expect(d).toHaveLength(12);
    expect(strictlyIncreasing(d)).toBe(true);
  });

  it("V151 다른 사람의 답 열 줄은 모두 다른 시각에 들어온다", () => {
    const d = delays(
      renderToStaticMarkup(<AnswersScene data={data} phase="play" />),
      "li",
    );
    expect(d).toHaveLength(10);
    expect(strictlyIncreasing(d)).toBe(true);
  });
});
