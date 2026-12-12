// 체크아웃 옆 패널(모바일은 아래 시트)과 서랍의 순수 규칙 (#311, 에픽 #307)
// 02 올해의 ○○ 서랍과 03·04 코너가 같이 쓴다. 화면 부품은 src/components/checkout/CheckoutPeek.tsx.
import { recordPath } from "./record-route";
import type { YearReviewEntry } from "./year-review";

/** 모바일 서랍은 처음 이만큼만 보이고 "더 보기"로 펼친다 */
export const SHELF_PREVIEW_COUNT = 4;

/** 접힌 서랍에서 이 순서(0부터)의 항목은 모바일에서 가려진다. 넓은 화면은 모두 보인다 */
export function isShelfItemCollapsed(
  index: number,
  expanded: boolean,
): boolean {
  return !expanded && index >= SHELF_PREVIEW_COUNT;
}

export function hiddenShelfCount(items: unknown[], expanded: boolean): number {
  return expanded ? 0 : Math.max(0, items.length - SHELF_PREVIEW_COUNT);
}

/** 패널의 이전·다음. 처음과 끝에서 멈춘다 */
export function stepPeekIndex(
  index: number,
  delta: -1 | 1,
  length: number,
): number {
  if (length <= 0) return 0;
  return Math.min(length - 1, Math.max(0, index + delta));
}

/** 그 글(모임 달 기준)을 읽는 주소 */
export function entryReadPath(
  year: number,
  entry: Pick<YearReviewEntry, "retroId" | "month">,
): string {
  const month = String(entry.month).padStart(2, "0");
  return recordPath(`${year}-${month}`, entry.retroId);
}

const SWIPE_MIN = 56;

/** 시트 안의 좌우 밀기. 세로 움직임이 더 크면 스크롤이라 보고 무시한다 */
export function swipeIntent(dx: number, dy: number): "next" | "prev" | null {
  if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.5)
    return null;
  return dx < 0 ? "next" : "prev";
}

/** 시트를 아래로 끌어 놓았을 때 닫을지. dy는 px, velocity는 px/ms */
export function shouldDismissSheet(dy: number, velocity: number): boolean {
  if (dy <= 0) return false;
  return dy >= 120 || (dy >= 48 && velocity >= 0.5);
}

// 서랍 색: 시안에서 서랍마다 달 색을 하나씩 썼다
const SHELF_TONES: Record<string, number> = {
  game: 1,
  homecook: 3,
  restaurant: 2,
  music: 9,
  made: 5,
  bought: 8,
};

export function shelfAccentMonth(key: string): number {
  return SHELF_TONES[key] ?? 1;
}

/** 사람 동그라미 색: 멤버 순서대로 달 색 1~12를 돌려 쓴다 */
export function personTone(people: string[], who: string): number {
  const index = people.indexOf(who);
  return index < 0 ? 1 : (index % 12) + 1;
}
