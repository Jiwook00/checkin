// 체크아웃 입장 화면과 시작 연출 (#314, F37)
//
// 입장 → 달력 뜯기 → 숫자 → 도장 → 표지 걷힘 → 페이지. 단계 시간은 INTRO_DURATION, 그림은 CheckoutIntro.tsx.
import type { YearReviewData, YearReviewStats } from "./year-review";

export type IntroPhase = "idle" | "flip" | "race" | "stamp" | "lift" | "done";

export type IntroAction =
  | { type: "start"; reduced: boolean }
  | { type: "next" }
  | { type: "skip" }
  | { type: "replay" };

const NEXT: Partial<Record<IntroPhase, IntroPhase>> = {
  flip: "race",
  race: "stamp",
  stamp: "lift",
  lift: "done",
};

// 각 단계가 머무는 시간(ms). 합이 약 5초다
export const INTRO_DURATION = {
  flip: 1750,
  race: 1250,
  stamp: 1200,
  lift: 800,
} as const satisfies Partial<Record<IntroPhase, number>>;

// 달력 한 장을 뜯는 간격(ms)
export const INTRO_TEAR_GAP = 130;

export function introReducer(
  phase: IntroPhase,
  action: IntroAction,
): IntroPhase {
  switch (action.type) {
    case "start":
      if (phase !== "idle") return phase;
      return action.reduced ? "done" : "flip";
    case "next":
      return NEXT[phase] ?? phase;
    case "skip":
      return phase === "flip" || phase === "race" || phase === "stamp"
        ? "lift"
        : phase;
    case "replay":
      return "idle";
  }
}

export function introCounts(stats: YearReviewStats) {
  return [
    { value: stats.posts, unit: "편의 회고" },
    { value: stats.chars, unit: "자" },
    { value: stats.comments + stats.reactions, unit: "번의 말 걸기" },
  ];
}

// 달력 아래 한 줄. 달마다 다음 사람의 글을 고르고, 그 사람이 그 달에 쓰지 않았으면 그다음 사람으로 넘어간다
export function introMonthTitles({
  months,
  timeline,
}: Pick<YearReviewData, "months" | "timeline">): (string | null)[] {
  return months.map(({ month }, index) => {
    for (let step = 0; step < timeline.length; step++) {
      const cell = timeline[(index + step) % timeline.length]?.cells[index];
      if (cell) return `${month}월 · 「${cell.title}」`;
    }
    return null;
  });
}

// --- 같은 탭에서 다시 들어오면 입장 화면을 건너뛴다 ------------------------------

export const INTRO_SEEN_KEY = "checkin:checkout-2026-intro";

type IntroStorage = Pick<Storage, "getItem" | "setItem">;

export function introSeen(storage: IntroStorage | undefined) {
  try {
    return storage?.getItem(INTRO_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function markIntroSeen(storage: IntroStorage | undefined) {
  try {
    storage?.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    // 저장소를 막은 브라우저는 다음에도 입장 화면을 본다
  }
}

export function tabStorage(): IntroStorage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}
