import { DAY_NAMES, type DateInfo } from "../types";
import { parseCalendarDate } from "./calendar-date";

export function voteDateInfo(date: string | null): DateInfo | null {
  const parsed = parseCalendarDate(date);
  if (!parsed || !date) return null;
  const dow = parsed.getUTCDay();
  return {
    date,
    month: parsed.getUTCMonth() + 1,
    day: parsed.getUTCDate(),
    dayName: DAY_NAMES[dow] ?? "",
    isWeekend: dow === 0 || dow === 6,
  };
}

export function buildVoteDates(
  dateFrom: string,
  dateTo: string,
  dates?: string[] | null,
): DateInfo[] {
  const result: DateInfo[] = [];
  if (dates?.length) {
    for (const date of [...new Set(dates)].sort()) {
      const info = voteDateInfo(date);
      if (info) result.push(info);
    }
    return result;
  }

  const from = parseCalendarDate(dateFrom);
  const to = parseCalendarDate(dateTo);
  if (!from || !to) return result;
  for (const date = from; date <= to; date.setUTCDate(date.getUTCDate() + 1)) {
    const info = voteDateInfo(date.toISOString().slice(0, 10));
    if (info) result.push(info);
  }
  return result;
}

export function buildCalendarRows(month: string): (number | null)[][] {
  const first = parseCalendarDate(`${month}-01`);
  if (!first) return [];
  const firstDow = first.getUTCDay();
  first.setUTCMonth(first.getUTCMonth() + 1, 0);
  const cells: (number | null)[] = Array<null>(firstDow).fill(null);
  for (let d = 1; d <= first.getUTCDate(); d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}
