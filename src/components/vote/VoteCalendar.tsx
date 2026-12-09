import type { DateInfo, VotePoll } from "../../types";
import { DAY_NAMES, usesHourGrid } from "../../types";
import { buildCalendarRows } from "../../lib/vote-dates";

interface VoteCalendarProps {
  poll: VotePoll;
  dates: DateInfo[];
  selectedDates: Set<string>;
  activeDate: string | null;
  allWeekdayVotes: Record<string, number>;
  allHourGridVotes: Record<string, number>;
  maxVoteCount: number;
  onToggleDate: (date: string) => void;
}

function VoteCalendarMonth({
  month,
  poll,
  dates,
  selectedDates,
  activeDate,
  allWeekdayVotes,
  allHourGridVotes,
  maxVoteCount,
  onToggleDate,
}: VoteCalendarProps & { month: string }) {
  const first = dates[0];
  const last = dates.at(-1);
  if (!first || !last) return null;
  const dateLabel = poll.dates?.length
    ? `${dates.map((info) => info.day).join(", ")}일`
    : `${first.day}일 ~ ${last.day}일`;
  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-1 mb-4">
        <span className="text-sm font-bold text-ink">
          {month.slice(0, 4)}년 {first.month}월
        </span>
        <span className="text-xs text-muted bg-surface-card rounded-full px-2 py-0.5">
          {dateLabel}
        </span>
      </div>

      {/* 요일 헤더 */}
      <div className="grid grid-cols-7 mb-1">
        {DAY_NAMES.map((d, i) => (
          <div
            key={d}
            className={`text-center text-xs font-medium py-1 ${i === 0 ? "text-red-400" : i === 6 ? "text-blue-400" : "text-muted"}`}
          >
            {d}
          </div>
        ))}
      </div>

      {/* 날짜 그리드 */}
      {buildCalendarRows(month).map((row, ri) => (
        <div key={ri} className="grid grid-cols-7">
          {row.map((day, di) => {
            if (!day) return <div key={di} className="aspect-square" />;
            const date = `${month}-${String(day).padStart(2, "0")}`;
            const dateInfo = dates.find((d) => d.date === date);
            const isMarked = selectedDates.has(date);
            const isActive = activeDate === date;
            const isSun = di === 0;
            const isSat = di === 6;
            const isWeekend = dateInfo?.isWeekend ?? false;
            const hourGrid = usesHourGrid(isWeekend, poll.type);
            const weekdayCount = !hourGrid ? (allWeekdayVotes[date] ?? 0) : 0;
            const hourGridCount = hourGrid ? (allHourGridVotes[date] ?? 0) : 0;
            const isTopVote = weekdayCount === maxVoteCount && weekdayCount > 0;

            if (!dateInfo) {
              return (
                <div
                  key={di}
                  className={`aspect-square flex items-center justify-center text-xs ${isSun ? "text-red-200" : isSat ? "text-blue-200" : "text-hairline"}`}
                >
                  {day}
                </div>
              );
            }

            return (
              <button
                key={di}
                data-date={date}
                onClick={() => onToggleDate(date)}
                className={`aspect-square flex flex-col items-center justify-center text-xs rounded-lg transition-all relative
            ${isMarked ? "bg-primary text-on-primary" : isActive ? "ring-2 ring-hairline text-ink font-semibold" : isTopVote ? "bg-emerald-50 ring-1 ring-emerald-200 text-ink" : "hover:bg-surface-card text-body font-medium"}
            ${isWeekend && !isMarked && !isActive && isSun ? "text-red-500" : ""}
            ${isWeekend && !isMarked && !isActive && isSat ? "text-blue-500" : ""}
          `}
              >
                <span>{day}</span>
                {!hourGrid && weekdayCount > 0 && (
                  <span
                    className={`text-[9px] leading-none mt-0.5 font-bold ${isMarked ? "text-on-primary/60" : isTopVote ? "text-emerald-600" : "text-muted"}`}
                  >
                    {weekdayCount}명
                  </span>
                )}
                {hourGrid && hourGridCount > 0 && (
                  <span
                    className={`text-[9px] leading-none mt-0.5 font-bold ${isMarked ? "text-on-primary/60" : "text-blue-400"}`}
                  >
                    {hourGridCount}명
                  </span>
                )}
                {isWeekend && hourGridCount === 0 && (
                  <span
                    className={`text-[9px] leading-none ${isMarked ? "opacity-60" : "opacity-40"}`}
                  >
                    주말
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default function VoteCalendar(props: VoteCalendarProps) {
  const { dates, maxVoteCount, allWeekdayVotes, allHourGridVotes } = props;
  const months = [...new Set(dates.map((info) => info.date.slice(0, 7)))];
  return (
    <div className="bg-canvas rounded-[12px] border border-hairline p-5">
      {months.length === 0 && (
        <p className="text-sm text-muted">선택할 날짜가 없어요.</p>
      )}
      {months.map((month) => (
        <VoteCalendarMonth
          key={month}
          {...props}
          month={month}
          dates={dates.filter((info) => info.date.startsWith(month))}
        />
      ))}

      {/* 범례 */}
      <div className="mt-4 pt-3 border-t border-hairline-soft flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <div className="w-3 h-3 rounded bg-primary" />
          <span>내가 가능</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <div className="w-3 h-3 rounded ring-2 ring-hairline" />
          <span>선택 중</span>
        </div>
        {maxVoteCount > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <div className="w-3 h-3 rounded bg-emerald-50 ring-1 ring-emerald-200" />
            <span>최다 득표</span>
          </div>
        )}
        {(Object.keys(allWeekdayVotes).length > 0 ||
          Object.keys(allHourGridVotes).length > 0) && (
          <div className="flex items-center gap-1 text-xs text-muted">
            <span className="text-[10px] font-bold">N명</span>
            <span>= 셀 안 응답 인원</span>
          </div>
        )}
      </div>
    </div>
  );
}
