// F37 체크아웃 입장 화면과 시작 연출 (docs/acceptance.md, #314)
import { describe, expect, it } from "vitest";
import {
  INTRO_SEEN_KEY,
  introCounts,
  introMonthTitles,
  introReducer,
  introSeen,
  markIntroSeen,
  type IntroPhase,
} from "./checkout-intro";
import type { YearReviewStats } from "./year-review";

const cell = (title: string) => ({ retroId: title, title });

describe("연출 단계", () => {
  it("F37 체크아웃 하기를 누르면 달력 뜯기부터 시작한다", () => {
    expect(introReducer("idle", { type: "start", reduced: false })).toBe(
      "flip",
    );
  });

  it("F37 움직임 줄이기면 버튼을 누르는 즉시 페이지가 나온다", () => {
    expect(introReducer("idle", { type: "start", reduced: true })).toBe("done");
  });

  it("F37 달력 → 숫자 → 도장 → 표지 걷힘 → 페이지 순서로만 넘어간다", () => {
    const order: IntroPhase[] = ["flip", "race", "stamp", "lift", "done"];
    for (let i = 0; i < order.length - 1; i++) {
      expect(introReducer(order[i]!, { type: "next" })).toBe(order[i + 1]);
    }
    expect(introReducer("idle", { type: "next" })).toBe("idle");
    expect(introReducer("done", { type: "next" })).toBe("done");
  });

  it("F37 연출 중 건너뛰기를 누르면 표지가 바로 걷힌다", () => {
    for (const phase of ["flip", "race", "stamp"] as const) {
      expect(introReducer(phase, { type: "skip" })).toBe("lift");
    }
    expect(introReducer("idle", { type: "skip" })).toBe("idle");
  });

  it("F37 연출 다시 보기는 입장 화면으로 돌아간다", () => {
    expect(introReducer("done", { type: "replay" })).toBe("idle");
  });
});

describe("연출에 쓰는 결산 데이터", () => {
  it("F37 숫자는 편·자·말 걸기(댓글+반응) 순서다", () => {
    const stats: YearReviewStats = {
      meetings: 11,
      posts: 52,
      members: 8,
      chars: 77658,
      comments: 100,
      reactions: 56,
      engagementSince: null,
      firstPoster: { who: [], count: 0 },
    };
    expect(introCounts(stats)).toEqual([
      { value: 52, unit: "편의 회고" },
      { value: 77658, unit: "자" },
      { value: 156, unit: "번의 말 걸기" },
    ]);
  });

  it("F37 달마다 한 사람의 회고 제목을 돌아가며 고르고, 그 사람이 없던 달은 다음 사람 글을 쓴다", () => {
    const titles = introMonthTitles({
      months: [1, 2, 3, 4].map((month) => ({ month, posts: 1 })),
      timeline: [
        { who: "가", cells: [cell("가1"), null, cell("가3"), null] },
        { who: "나", cells: [cell("나1"), null, null, cell("나4")] },
      ],
    });
    expect(titles).toEqual([
      "1월 · 「가1」",
      null,
      "3월 · 「가3」",
      "4월 · 「나4」",
    ]);
  });
});

describe("같은 탭에서 다시 들어오기", () => {
  it("F37 표시를 남기면 같은 탭 저장소에서 본 것으로 읽는다", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    };
    expect(introSeen(storage)).toBe(false);
    markIntroSeen(storage);
    expect(store.has(INTRO_SEEN_KEY)).toBe(true);
    expect(introSeen(storage)).toBe(true);
  });

  it("F37 저장소를 쓸 수 없으면 입장 화면을 보여 주고 오류를 내지 않는다", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(introSeen(broken)).toBe(false);
    expect(() => markIntroSeen(broken)).not.toThrow();
    expect(introSeen(undefined)).toBe(false);
  });
});
