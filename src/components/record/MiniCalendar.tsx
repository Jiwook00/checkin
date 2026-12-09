import type { RecordCalendarCell } from "../../lib/record";
import type { CssVars } from "./cssVars";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

interface MiniCalendarProps {
  month: string;
  currentMonth: string;
  cells: RecordCalendarCell[];
  today: string;
  // 확정 날짜면 칠하고, 다가오는·추정 날짜는 테두리만 그린다
  meetingFilled: boolean;
  canGoPrevious: boolean;
  canGoNext: boolean;
  onMonthChange: (delta: number) => void;
  onCurrentMonth: () => void;
  onYearOpen: () => void;
  onMeetingHover: (hovering: boolean) => void;
}

function MonthButton({
  label,
  path,
  disabled,
  onClick,
}: {
  label: string;
  path: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-[30px] place-items-center rounded-paper-day hover:bg-paper-ink/5 disabled:opacity-30 disabled:hover:bg-transparent"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-4 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
      >
        <path d={path} />
      </svg>
    </button>
  );
}

// 모임 날만 그달 색으로 칠한다. 글 쓴 날 점은 없다.
export default function MiniCalendar({
  month,
  currentMonth,
  cells,
  today,
  meetingFilled,
  canGoPrevious,
  canGoNext,
  onMonthChange,
  onCurrentMonth,
  onYearOpen,
  onMeetingHover,
}: MiniCalendarProps) {
  return (
    <div>
      <div className="flex items-center gap-0.5">
        <b className="flex-1 font-paper-title text-[19px] font-bold whitespace-nowrap">
          {Number(month.slice(5))}월{" "}
          <span className="text-[13px] font-medium text-paper-faint">
            {month.slice(0, 4)}
          </span>
        </b>
        {month !== currentMonth && (
          <button
            type="button"
            aria-label="이번 달로"
            onClick={onCurrentMonth}
            style={
              {
                "--current-month-color": `var(--color-month-${Number(currentMonth.slice(5))})`,
              } as CssVars
            }
            className="group relative grid size-[30px] place-items-center rounded-paper-day text-(--current-month-color) hover:bg-paper-ink/5"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="size-4 fill-none stroke-current stroke-2"
            >
              <circle cx="12" cy="12" r="8" />
              <circle
                cx="12"
                cy="12"
                r="2.4"
                className="fill-current stroke-none"
              />
            </svg>
            <span
              role="tooltip"
              className="pointer-events-none invisible absolute top-full left-1/2 z-10 -translate-x-1/2 rounded-paper-day bg-paper-ink px-2.5 py-1 font-paper-title text-xs font-medium whitespace-nowrap text-paper-white before:absolute before:bottom-full before:left-1/2 before:-translate-x-1/2 before:border-4 before:border-t-0 before:border-transparent before:border-b-paper-ink group-focus-visible:visible group-hover:visible"
            >
              이번 달로
            </span>
          </button>
        )}
        <button
          type="button"
          aria-label="연도 보기"
          onClick={onYearOpen}
          className="grid size-[30px] place-items-center rounded-paper-day hover:bg-paper-ink/5"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-4 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
          >
            <rect x="4" y="4" width="6" height="6" rx="1.5" />
            <rect x="14" y="4" width="6" height="6" rx="1.5" />
            <rect x="4" y="14" width="6" height="6" rx="1.5" />
            <rect x="14" y="14" width="6" height="6" rx="1.5" />
          </svg>
        </button>
        <MonthButton
          label="이전 달"
          path="M15 6l-6 6 6 6"
          disabled={!canGoPrevious}
          onClick={() => onMonthChange(-1)}
        />
        <MonthButton
          label="다음 달"
          path="M9 6l6 6-6 6"
          disabled={!canGoNext}
          onClick={() => onMonthChange(1)}
        />
      </div>
      <div
        role="grid"
        aria-label={`${month} 달력`}
        className="mt-1.5 grid grid-cols-7 gap-y-0.5 text-center text-sm leading-[26px] font-medium tabular-nums"
      >
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="text-[13px] text-paper-faint">
            {weekday}
          </span>
        ))}
        {cells.map(({ date, day, inMonth, isMeeting }) => {
          const style = `inline-block min-w-[26px] rounded-paper-day ${
            date === today
              ? "underline decoration-2 underline-offset-[3px]"
              : ""
          }`;
          return (
            <span
              key={date}
              role="gridcell"
              className={`h-8 ${inMonth ? "" : "text-paper-faint opacity-55"}`}
            >
              {isMeeting ? (
                <button
                  type="button"
                  aria-label={`${date} 모임 날`}
                  onMouseEnter={() => onMeetingHover(true)}
                  onMouseLeave={() => onMeetingHover(false)}
                  onFocus={() => onMeetingHover(true)}
                  onBlur={() => onMeetingHover(false)}
                  className={`${style} cursor-pointer ${
                    meetingFilled
                      ? "bg-(--mc) text-(--on)"
                      : "text-(--mc) shadow-[inset_0_0_0_2px_var(--mc)]"
                  }`}
                >
                  {day}
                </button>
              ) : (
                <b className={`${style} font-medium`}>{day}</b>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}
