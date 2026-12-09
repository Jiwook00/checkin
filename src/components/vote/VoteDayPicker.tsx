import type { DateInfo } from "../../types";
import { usesHourGrid } from "../../types";
import { dayTitle, hourLabel } from "../../lib/vote-select";

interface VoteDayPickerProps {
  info: DateInfo;
  pollType: "online" | "offline";
  weekdayTime: string;
  /** 주말·오프라인 날에 고를 수 있는 시작 시간 */
  hours: number[];
  /** 이 날짜를 골랐는지 (평일 칩이 눌린 상태) */
  selected: boolean;
  selectedHours: Set<number>;
  /** 나를 뺀 다른 멤버의 평일 응답 수 */
  othersWeekday: number | undefined;
  /** 나를 뺀 다른 멤버가 시간마다 고른 수 */
  othersHours: Record<number, number> | undefined;
  onToggleDate: () => void;
  onToggleHour: (hour: number) => void;
  /** 시트는 제목을 `PaperDialog`가 그린다 */
  showTitle?: boolean;
}

const CHIP =
  "min-h-10 rounded-paper-pill border-[1.5px] px-4 py-1.5 font-paper-title text-[15px] font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink";
const CHIP_ON = "border-(--mc) bg-(--mc) text-(--on)";
const CHIP_OFF =
  "border-paper-line bg-paper-card text-paper-ink hover:border-paper-ink";

/** 후보 날 하나의 시간 칩. 칩을 눌러야 그 날짜·시간을 고른 것이다 */
export default function VoteDayPicker({
  info,
  pollType,
  weekdayTime,
  hours,
  selected,
  selectedHours,
  othersWeekday,
  othersHours,
  onToggleDate,
  onToggleHour,
  showTitle = true,
}: VoteDayPickerProps) {
  const hourGrid = usesHourGrid(info.isWeekend, pollType);
  const others = Object.entries(othersHours ?? {})
    .map(([hour, count]) => ({ hour: Number(hour), count }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => a.hour - b.hour)
    .map(({ hour, count }) => `${hourLabel(hour)} ${count}명`);
  const note = hourGrid
    ? others.length > 0
      ? `다른 멤버가 골랐어요 · ${others.join(" · ")}`
      : null
    : othersWeekday
      ? `다른 멤버 ${othersWeekday}명이 가능해요`
      : null;

  return (
    <div>
      {showTitle && (
        <>
          <p className="font-paper-title text-[13px] font-semibold text-paper-soft">
            고른 날
          </p>
          <p className="mt-0.5 mb-3 font-paper-title text-xl font-bold tracking-[-0.01em] text-paper-ink">
            {dayTitle(info)}
          </p>
        </>
      )}
      {hourGrid && hours.length === 0 ? (
        <p className="text-sm text-paper-soft">
          시작 시간이 아직 정해지지 않았어요.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {hourGrid ? (
            hours.map((hour) => {
              const on = selectedHours.has(hour);
              return (
                <button
                  key={hour}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggleHour(hour)}
                  className={`${CHIP} ${on ? CHIP_ON : CHIP_OFF}`}
                >
                  {hourLabel(hour)}
                </button>
              );
            })
          ) : (
            <button
              type="button"
              aria-pressed={selected}
              onClick={onToggleDate}
              className={`${CHIP} ${selected ? CHIP_ON : CHIP_OFF}`}
            >
              {weekdayTime}
            </button>
          )}
        </div>
      )}
      <p className="mt-3 text-[13px] text-paper-soft">
        {hourGrid
          ? "가능한 시작 시간을 모두 골라요."
          : `평일은 ${weekdayTime} 시작으로 정해져 있어요.`}
      </p>
      {note && <p className="mt-1 text-[13px] text-paper-soft">{note}</p>}
    </div>
  );
}
