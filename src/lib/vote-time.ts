import type { VoteDateSelection, VotePoll, VoteResponse } from "../types";
import { clockTime } from "./calendar-date";

/** 시간만 고르는 날짜(설정값 하나). 열린 오프라인 투표의 후보에 이 날짜가 있을 때만 시간 고르기가 뜬다 (#367) */
export const TIME_PICK_DATE = "2027-01-16";

/** 투표의 time_start~time_end를 1시간 단위로. 끝 시각의 칸도 포함한다(기존 시간 그리드와 같다) */
export function hourRange(poll: Pick<VotePoll, "time_start" | "time_end">) {
  const start = Number(clockTime(poll.time_start)?.slice(0, 2));
  const end = Number(clockTime(poll.time_end)?.slice(0, 2));
  if (!Number.isInteger(start) || !Number.isInteger(end) || end < start)
    return [];
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

/**
 * 그어 고르기. 시작 칸에서 지금 칸까지 사이를 모두 `on`(켜는 중이면 true)으로 칠한다.
 * 빨리 그어 건너뛴 칸도 같이 바뀐다. 시간 범위 밖의 칸은 건드리지 않는다
 */
export function applyDrag(
  selected: Set<number>,
  on: boolean,
  from: number,
  to: number,
  hours: number[],
): Set<number> {
  const next = new Set(selected);
  const [lo, hi] = from <= to ? [from, to] : [to, from];
  for (const hour of hours) {
    if (hour < lo || hour > hi) continue;
    if (on) next.add(hour);
    else next.delete(hour);
  }
  return next;
}

/** 12 → "12시", 13 → "1시" (오후 표기) */
export function hourName(hour: number): string {
  return `${hour > 12 ? hour - 12 : hour}시`;
}

/** [13,14,15,16] → "오후 1시~4시", [12,14,15] → "오후 12시, 2시~3시" */
export function rangeLabel(hours: number[]): string {
  if (hours.length === 0) return "아직 고른 시간이 없어요";
  const runs: [number, number][] = [];
  for (const hour of [...hours].sort((a, b) => a - b)) {
    const last = runs.at(-1);
    if (last && last[1] === hour - 1) last[1] = hour;
    else runs.push([hour, hour]);
  }
  return (
    "오후 " +
    runs
      .map(([a, b]) =>
        a === b ? hourName(a) : `${hourName(a)}~${hourName(b)}`,
      )
      .join(", ")
  );
}

/** 응답에서 그 날짜의 hours. 없으면 빈 배열 */
export function hoursOn(response: VoteResponse | undefined, date: string) {
  return response?.selected_dates.find((s) => s.date === date)?.hours ?? [];
}

/** 시간마다 그 날짜에 그 시간을 고른 사람 수. 다른 날 응답은 세지 않는다 */
export function hourCounts(
  responses: VoteResponse[],
  date: string,
  hours: number[],
): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const hour of hours) {
    counts[hour] = responses.filter((r) =>
      hoursOn(r, date).includes(hour),
    ).length;
  }
  return counts;
}

/** 그 날짜 시간을 고른 사람(투표한 사람)을 먼저, 아직 안 한 사람을 뒤에. 각 안에서는 `memberIds` 순서를 지킨다 */
export function splitVoters(
  memberIds: string[],
  responses: VoteResponse[],
  date: string,
): { voted: string[]; pending: string[] } {
  const votedIds = new Set(
    responses
      .filter((r) => hoursOn(r, date).length > 0)
      .map((r) => r.member_id),
  );
  return {
    voted: memberIds.filter((id) => votedIds.has(id)),
    pending: memberIds.filter((id) => !votedIds.has(id)),
  };
}

/**
 * 내 응답의 한 날짜 hours만 바꾼 새 응답 내용. 다른 날짜 항목은 그대로 둔다.
 * 시간을 모두 지우면 그 항목을 빼고, 남는 날짜가 없으면 못 가요(cannot_attend)가 된다
 */
export function mergeHours(
  current: VoteDateSelection[],
  date: string,
  hours: number[],
): { selected_dates: VoteDateSelection[]; cannot_attend: boolean } {
  const sorted = [...new Set(hours)].sort((a, b) => a - b);
  const others = current.filter((s) => s.date !== date);
  const hadDate = current.some((s) => s.date === date);
  const selected_dates: VoteDateSelection[] =
    sorted.length === 0
      ? others
      : hadDate
        ? current.map((s) => (s.date === date ? { date, hours: sorted } : s))
        : [...others, { date, hours: sorted }].sort((a, b) =>
            a.date.localeCompare(b.date),
          );
  return { selected_dates, cannot_attend: selected_dates.length === 0 };
}
