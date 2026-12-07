// 일정 투표 집계. 기준과 테스트는 vote-tally.test.tsx (docs/acceptance.md V 항목)
import type { DateInfo, TallyItem, VotePoll, VoteResponse } from "../types";
import { usesHourGrid } from "../types";
import type { MemberInfo } from "./vote";

export function computeWeekdayVotes(
  others: VoteResponse[],
  dates: DateInfo[],
  pollType: "online" | "offline",
): Record<number, number> {
  const result: Record<number, number> = {};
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
): Record<number, number> {
  const result: Record<number, number> = {};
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
): Record<number, Record<number, number>> {
  const result: Record<number, Record<number, number>> = {};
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
          date: dateInfo.date,
          dayName: dateInfo.dayName,
          isWeekend: true,
          count,
          time: `${hourStr}:00`,
          voters: hourVoters[Number(hourStr)] ?? [],
        });
      }
    } else {
      // 평일: 날짜 단위 집계
      const avail = allResponses.filter((r) =>
        r.selected_dates.some((s) => s.date === dateInfo.date),
      );
      if (avail.length === 0) continue;
      items.push({
        date: dateInfo.date,
        dayName: dateInfo.dayName,
        isWeekend: false,
        count: avail.length,
        time: poll.time_weekday ?? "22:00",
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
