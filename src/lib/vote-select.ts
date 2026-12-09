import type { DateInfo } from "../types";
import { usesHourGrid } from "../types";

/** 16 → "16:00". 칩과 요약이 득표 현황의 시간 표기와 같다 */
export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

/** "12월 12일 토요일" */
export function dayTitle(info: DateInfo): string {
  return `${info.month}월 ${info.day}일 ${info.dayName}요일`;
}

interface SummaryInput {
  dates: DateInfo[];
  selectedDates: Set<string>;
  weekendHours: Record<string, Set<number>>;
  pollType: "online" | "offline";
  weekdayTime: string;
}

export interface VoteSelectionSummary {
  /** 날짜 순서로 "9일 21:00", "12일 16:00·19:00" */
  items: string[];
  /** `items`와 같은 순서의 날짜(YYYY-MM-DD) */
  dates: string[];
  /** 고른 (날짜, 시간) 칸의 수. 시간을 못 고른 날은 세지 않는다 */
  slots: number;
}

export function voteSelectionSummary({
  dates,
  selectedDates,
  weekendHours,
  pollType,
  weekdayTime,
}: SummaryInput): VoteSelectionSummary {
  const spansMonths =
    dates[0]?.date.slice(0, 7) !== dates.at(-1)?.date.slice(0, 7);
  const items: string[] = [];
  const picked: string[] = [];
  let slots = 0;
  for (const info of dates) {
    if (!selectedDates.has(info.date)) continue;
    picked.push(info.date);
    const day = `${spansMonths ? `${info.month}월 ` : ""}${info.day}일`;
    if (!usesHourGrid(info.isWeekend, pollType)) {
      items.push(`${day} ${weekdayTime}`);
      slots += 1;
      continue;
    }
    const hours = [...(weekendHours[info.date] ?? [])].sort((a, b) => a - b);
    items.push(
      `${day} ${hours.length > 0 ? hours.map(hourLabel).join("·") : "시간 미선택"}`,
    );
    slots += hours.length;
  }
  return { items, dates: picked, slots };
}
