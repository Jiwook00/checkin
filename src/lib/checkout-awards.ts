// 체크아웃 05 어워드·06 열한 달·07 1월의 나 (#313)
import { SHELF_PREVIEW_COUNT } from "./checkout-peek";
import type { YearReviewTimelineRow } from "./year-review";
import { isGenericMonthTitle } from "./year-review";

/** 수상자 표시. 동점이면 모두, 아무도 없으면 안내 문구 */
export function winnersLabel(winners: string[]): string {
  return winners.length ? winners.join("·") : "이번엔 없어요";
}

// 어워드 8개가 쓰는 달 색 (시안 순서)
const AWARD_MONTHS = [1, 2, 3, 4, 5, 6, 9, 11];

/** index번째 어워드의 달 색 번호(1~12) */
export function awardMonth(index: number): number {
  return AWARD_MONTHS[index % AWARD_MONTHS.length]!;
}

type TimelineCell = NonNullable<YearReviewTimelineRow["cells"][number]>;

/** 열한 달 칸에 보이는 제목. "N월 회고"뿐이면 첫 소제목으로 대신한다 */
export function timelineCellTitle(cell: TimelineCell): string {
  return cell.heading && isGenericMonthTitle(cell.title)
    ? cell.heading
    : cell.title;
}

export function allAwardsOpen(
  opened: ReadonlySet<string>,
  ids: string[],
): boolean {
  return ids.length > 0 && ids.every((id) => opened.has(id));
}

/** "한 번에 모두 열기/모두 닫기" */
export function toggleAllAwards(
  opened: ReadonlySet<string>,
  ids: string[],
): Set<string> {
  return allAwardsOpen(opened, ids) ? new Set() : new Set(ids);
}

// 서랍의 "더 보기"(#311)와 같은 개수
export const PLAN_STEPS_SHOWN = SHELF_PREVIEW_COUNT;

export function visiblePlanSteps<T>(steps: T[], expanded: boolean) {
  if (expanded || steps.length <= PLAN_STEPS_SHOWN)
    return { shown: steps, hidden: 0 };
  return {
    shown: steps.slice(0, PLAN_STEPS_SHOWN),
    hidden: steps.length - PLAN_STEPS_SHOWN,
  };
}
