// 체크아웃 장 틀의 규칙 (#327, docs/acceptance.md V66~V72)
//
// 장 하나는 `ChapterDef`(id·이름·데이터가 있는지·끝나는 시각·그리는 컴포넌트)다. 틀은 장 목록과 장 상태만 다루고
// 데이터 모양은 모른다(제네릭 D). 뒤 이슈가 장을 `CHAPTERS` 배열에 끼워 넣는다.
// 장 안의 움직임은 CSS 변수 `--d`(지연)와 틀이 붙이는 `.play`/`.done` 두 상태로 통일한다. JS가 필요한 장은
// 컴포넌트가 받는 `phase`를 본다.
import { createContext, type ComponentType } from "react";

export type Phase = "play" | "done";

export type SceneProps<D> = { data: D; phase: Phase };

export type ChapterDef<D> = {
  id: string;
  /** 장 머리에 번호와 함께 한 줄로 보이는 이름 */
  title: string;
  /** true면 장 머리(번호·이름)를 그리지 않는다. 표지처럼 틀 없이 꽉 차는 장 */
  bare?: boolean;
  /** false면 다른 사람 이름이 나와 공유 이미지에서 제외하는 장 */
  shareImage?: false;
  /** 이 사람에게 이 장이 있는지. false면 목록에서 빠진다 */
  has: (data: D) => boolean;
  /** 장 안 움직임이 끝나는 시각(ms). 지나면 `.done` */
  duration: number;
  Scene: ComponentType<SceneProps<D>>;
  /** 다음 장이 이 id면 미끄러지지 않고 `data-morph`가 같은 요소를 그 자리로 옮겨 잇는다 (V154) */
  morphTo?: string;
};

/** 잇기 전환(V154)이 끝날 때까지의 시간(ms). 짝 요소 이동 520ms, 빠지는 요소는 0.6초 안 */
export const MORPH_MS = 900;
/** 잇기 전환으로 들어온 장이면 true. 옮겨 온 요소는 처음부터 끝 값으로 그린다 */
export const StoryArrival = createContext(false);

/** 한 장 요약 장의 id. 건너뛰기와 다시 열기가 여기로 간다 */
export const SUMMARY_ID = "summary";

/** 마지막 "다른 멤버의 체크아웃" 장의 id. 위 "멤버" 버튼이 이 장으로 간다 (#371) */
export const MEMBERS_ID = "members";

export const EDGE_PX = 24;
export const SWIPE_PX = 44;
/** 장 사이 가로 전환 시간(ms). CSS `--checkout-slide`와 같다 */
export const SLIDE_MS = 360;
/** 다시 열면 한 장 요약부터 보여 주려고 기억하는 자리 (localStorage 한 칸) */
export const SEEN_KEY = "checkin:checkout-2026:seen";

export function pickChapters<D>(
  defs: readonly ChapterDef<D>[],
  data: D,
): ChapterDef<D>[] {
  return defs.filter((c) => c.has(data));
}

export function skipIndex(chapters: readonly { id: string }[]): number {
  const i = chapters.findIndex((c) => c.id === SUMMARY_ID);
  return i === -1 ? Math.max(0, chapters.length - 1) : i;
}

export type StoryState = {
  index: number;
  phase: Phase;
  /** 마지막 이동 방향. 0이면 전환 없음 */
  dir: -1 | 0 | 1;
  /** 전환 중 밀려나는 장. `settle`로 지운다 */
  from: number | null;
  count: number;
  reduced: boolean;
};

export type StoryAction =
  | { type: "next" } // 탭·키보드: 움직이는 중이면 끝 상태로, 아니면 다음 장
  | { type: "advance" } // 손짓: 바로 다음 장
  | { type: "prev" }
  | { type: "finish" }
  | { type: "settle" }
  | { type: "goto"; index: number };

export function storyReducer(s: StoryState, a: StoryAction): StoryState {
  const enter = (index: number): StoryState => ({
    ...s,
    index,
    phase: s.reduced ? "done" : "play",
    dir: s.reduced ? 0 : index > s.index ? 1 : -1,
    from: s.reduced ? null : s.index,
  });
  switch (a.type) {
    case "settle":
      return s.from === null ? s : { ...s, from: null };
    case "finish":
      return s.phase === "done" ? s : { ...s, phase: "done", dir: 0 };
    case "next":
      if (s.phase === "play") return { ...s, phase: "done" };
      return s.index < s.count - 1 ? enter(s.index + 1) : s;
    case "advance":
      return s.index < s.count - 1 ? enter(s.index + 1) : s;
    case "prev":
      if (s.index === 0) return s;
      // 지나온 장은 다시 재생하지 않는다
      return {
        ...s,
        index: s.index - 1,
        phase: "done",
        dir: s.reduced ? 0 : -1,
      };
    case "goto": {
      const index = Math.max(0, Math.min(s.count - 1, a.index));
      return index === s.index ? s : enter(index);
    }
  }
}

export function tapZone(x: number, width: number): "prev" | "next" {
  return x < width / 3 ? "prev" : "next";
}

/** 가장자리 24px에서 시작한 손짓은 카카오톡 뒤로 가기와 겹치니 무시한다 */
export function swipeIntent(g: {
  startX: number;
  dx: number;
  dy: number;
  width: number;
}): "next" | "prev" | null {
  if (g.startX <= EDGE_PX || g.startX >= g.width - EDGE_PX) return null;
  if (Math.abs(g.dx) <= SWIPE_PX || Math.abs(g.dx) <= Math.abs(g.dy) * 1.5)
    return null;
  return g.dx < 0 ? "next" : "prev";
}

export const chapterHash = (index: number) => `#c=${index + 1}`;

export function openingIndex(
  chapters: readonly { id: string }[],
  hash: string,
  seen: boolean,
): { index: number; resumed: boolean } {
  const n = Number(/^#c=(\d+)$/.exec(hash)?.[1]);
  if (Number.isInteger(n) && n >= 1 && n <= chapters.length)
    return { index: n - 1, resumed: false };
  if (seen && chapters.some((c) => c.id === SUMMARY_ID))
    return { index: skipIndex(chapters), resumed: true };
  return { index: 0, resumed: false };
}
