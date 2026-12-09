// 일정 투표 집계. 기준과 테스트는 vote-tally.test.tsx (docs/acceptance.md V 항목)
import type { DateInfo, TallyItem, VotePoll, VoteResponse } from "../types";
import { usesHourGrid } from "../types";
import type { MemberInfo } from "./vote";
import { clockTime } from "./calendar-date";

export function computeWeekdayVotes(
  others: VoteResponse[],
  dates: DateInfo[],
  pollType: "online" | "offline",
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const { date } of dates.filter(
    (d) => !usesHourGrid(d.isWeekend, pollType),
  )) {
    let count = 0;
    for (const r of others) {
      if (r.selected_dates.some((s) => s.date === date)) count++;
    }
    if (count > 0) result[date] = count;
  }
  return result;
}

// 시간을 고르는 날의 캘린더 인원: 그날 한 시간이라도 고른 사람 수 (응답은 멤버당 1개)
export function computeHourGridVotes(
  responses: VoteResponse[],
  dates: DateInfo[],
  pollType: "online" | "offline",
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const { date } of dates.filter((d) =>
    usesHourGrid(d.isWeekend, pollType),
  )) {
    const count = responses.filter((r) =>
      r.selected_dates.some((s) => s.date === date && s.hours.length > 0),
    ).length;
    if (count > 0) result[date] = count;
  }
  return result;
}

export function computeWeekendHourVotes(
  others: VoteResponse[],
  dates: DateInfo[],
  weekendHourRange: number[],
  pollType: "online" | "offline",
): Record<string, Record<number, number>> {
  const result: Record<string, Record<number, number>> = {};
  for (const { date } of dates.filter((d) =>
    usesHourGrid(d.isWeekend, pollType),
  )) {
    for (const hour of weekendHourRange) {
      let count = 0;
      for (const r of others) {
        const sel = r.selected_dates.find((s) => s.date === date);
        if (sel?.hours.includes(hour)) count++;
      }
      if (count > 0) {
        if (!result[date]) result[date] = {};
        result[date][hour] = count;
      }
    }
  }
  return result;
}

export function computeVoteTally(
  allResponses: VoteResponse[],
  dates: DateInfo[],
  poll: VotePoll,
  memberNicknames: Record<string, MemberInfo>,
): TallyItem[] {
  const items: TallyItem[] = [];

  for (const dateInfo of dates) {
    if (usesHourGrid(dateInfo.isWeekend, poll.type)) {
      // 시간 그리드 날: (날짜 × 시간) 단위로 각각 집계
      const hourCounts: Record<number, number> = {};
      const hourVoters: Record<
        number,
        { memberId: string; name: string; avatarUrl: string | null }[]
      > = {};
      for (const r of allResponses) {
        const sel = r.selected_dates.find((s) => s.date === dateInfo.date);
        for (const h of sel?.hours ?? []) {
          hourCounts[h] = (hourCounts[h] ?? 0) + 1;
          if (!hourVoters[h]) hourVoters[h] = [];
          hourVoters[h].push({
            memberId: r.member_id,
            name: memberNicknames[r.member_id]?.nickname ?? r.member_id,
            avatarUrl: memberNicknames[r.member_id]?.avatarUrl ?? null,
          });
        }
      }
      for (const [hourStr, count] of Object.entries(hourCounts)) {
        items.push({
          ...dateInfo,
          count,
          time: `${hourStr.padStart(2, "0")}:00`,
          voters: hourVoters[Number(hourStr)] ?? [],
        });
      }
    } else {
      // 평일: 날짜 단위 집계
      const time = clockTime(poll.time_weekday) ?? "22:00";
      const avail = allResponses.filter((r) =>
        r.selected_dates.some((s) => s.date === dateInfo.date),
      );
      if (avail.length === 0) continue;
      items.push({
        ...dateInfo,
        count: avail.length,
        time,
        voters: avail.map((r) => ({
          memberId: r.member_id,
          name: memberNicknames[r.member_id]?.nickname ?? r.member_id,
          avatarUrl: memberNicknames[r.member_id]?.avatarUrl ?? null,
        })),
      });
    }
  }

  return items.sort((a, b) => b.count - a.count);
}

export type VoteLevel = 0 | 1 | 2 | 3 | 4;

// 달력 칸 색의 단계(F21). 표가 없으면 0, 최다 득표(max)면 4, 그 사이는 득표 비율로 1~4에 나눈다
export function voteLevel(count: number, max: number): VoteLevel {
  if (count <= 0) return 0;
  if (max <= 0 || count >= max) return 4;
  const ratio = count / max;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}
