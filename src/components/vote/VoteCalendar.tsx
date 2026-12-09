import type { DateInfo, VotePoll } from "../../types";
import { DAY_NAMES, usesHourGrid } from "../../types";
import { buildCalendarRows } from "../../lib/vote-dates";
import { voteLevel, type VoteLevel } from "../../lib/vote-tally";

interface VoteCalendarProps {
  poll: VotePoll;
  dates: DateInfo[];
  selectedDates: Set<string>;
  activeDate: string | null;
  allWeekdayVotes: Record<string, number>;
  allHourGridVotes: Record<string, number>;
  // 모든 칸 중 가장 많은 득표. 칸 색의 단계(F21)를 나누는 기준이다
  maxVoteCount: number;
  onToggleDate: (date: string) => void;
}

// 득표 단계마다 그달 색(--mc)을 카드 종이에 섞는 비율. 0은 선만 둔다
const LEVEL_CLASS: Record<VoteLevel, string> = {
  0: "bg-paper-card shadow-[inset_0_0_0_1px_var(--color-paper-line)]",
  1: "bg-[color-mix(in_srgb,var(--mc)_12%,var(--color-paper-card))]",
  2: "bg-[color-mix(in_srgb,var(--mc)_24%,var(--color-paper-card))]",
  3: "bg-[color-mix(in_srgb,var(--mc)_36%,var(--color-paper-card))]",
  4: "bg-[color-mix(in_srgb,var(--mc)_48%,var(--color-paper-card))]",
};

const CELL = "flex h-12 flex-col items-center justify-center md:h-[58px]";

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
    ? `후보 ${dates.map((info) => info.day).join("·")}일`
    : `${first.day}일 ~ ${last.day}일`;
  return (
    <div className="mb-4 last:mb-0">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <b className="font-paper-title text-[19px] font-bold text-paper-ink">
          {first.month}월
        </b>
        <span className="text-[13px] font-medium text-paper-faint">
          {month.slice(0, 4)}
        </span>
        <span className="ml-auto text-[13px] text-paper-soft">{dateLabel}</span>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-1 text-center">
        {DAY_NAMES.map((d) => (
          <span key={d} className="py-1 text-xs font-medium text-paper-faint">
            {d}
          </span>
        ))}
      </div>

      {buildCalendarRows(month).map((row, ri) => (
        <div key={ri} className="mb-1 grid grid-cols-7 gap-1">
          {row.map((day, di) => {
            if (!day) return <div key={di} className={CELL} />;
            const date = `${month}-${String(day).padStart(2, "0")}`;
            const dateInfo = dates.find((d) => d.date === date);
            if (!dateInfo) {
              return (
                <div
                  key={di}
                  className={`${CELL} text-sm font-medium text-paper-faint tabular-nums opacity-55`}
                >
                  {day}
                </div>
              );
            }
            const isMarked = selectedDates.has(date);
            const isActive = activeDate === date;
            const hourGrid = usesHourGrid(dateInfo.isWeekend, poll.type);
            const count =
              (hourGrid ? allHourGridVotes[date] : allWeekdayVotes[date]) ?? 0;
            const level = voteLevel(count, maxVoteCount);
            return (
              <button
                key={di}
                type="button"
                data-date={date}
                data-level={level}
                data-mine={isMarked}
                aria-pressed={isMarked}
                onClick={() => onToggleDate(date)}
                className={`${CELL} gap-0.5 rounded-paper-day font-paper-ui text-sm font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink ${
                  isActive
                    ? "bg-(--mc) text-(--on)"
                    : `${LEVEL_CLASS[level]} text-paper-ink`
                } ${isMarked ? "shadow-[inset_0_0_0_2.5px_var(--mc)]" : ""}`}
              >
                <span>{day}</span>
                {count > 0 ? (
                  <span className="text-[11px] leading-none font-semibold">
                    {count}명
                  </span>
                ) : (
                  dateInfo.isWeekend && (
                    <span className="text-[10px] leading-none opacity-60">
                      주말
                    </span>
                  )
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

const SWATCH = "size-3.5 rounded-[4px]";

export default function VoteCalendar(props: VoteCalendarProps) {
  const { dates } = props;
  const months = [...new Set(dates.map((info) => info.date.slice(0, 7)))];
  return (
    <div className="rounded-paper-card bg-paper-card p-4 md:p-5">
      {months.length === 0 && (
        <p className="text-sm text-paper-soft">선택할 날짜가 없어요.</p>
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
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-paper-line pt-3 text-xs text-paper-soft">
        <span className="flex items-center gap-1.5">
          <i className={`${SWATCH} shadow-[inset_0_0_0_2.5px_var(--mc)]`} />
          내가 가능
        </span>
        <span className="flex items-center gap-1.5">
          <i className={`${SWATCH} bg-(--mc)`} />
          선택 중
        </span>
        <span className="flex items-center gap-1.5">
          적게
          {([1, 2, 3, 4] as const).map((level) => (
            <i key={level} className={`${SWATCH} ${LEVEL_CLASS[level]}`} />
          ))}
          많이
        </span>
        <span className="tabular-nums">칸 숫자 = 그날 고른 사람 수</span>
      </div>
    </div>
  );
}
