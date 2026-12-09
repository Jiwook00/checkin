import PaperButton from "../paper/PaperButton";
import PaperDialog from "../paper/PaperDialog";
import { dayTitle } from "../../lib/vote-select";
import VoteDayPicker from "./VoteDayPicker";
import {
  CannotAttendLink,
  SaveStatus,
  type VoteSelectProps,
} from "./VoteSelectPanel";

/** 폰(md 미만): 고른 날 칩 줄 · 못 가요 · 시간 시트 · 하단 고정 저장 막대 */
export default function VoteSelectPhone(props: VoteSelectProps) {
  const {
    pollType,
    weekdayTime,
    hours,
    activeDateInfo,
    selectedDates,
    weekendHours,
    othersWeekday,
    othersHours,
    summary,
    cannotAttend,
    saved,
    saving,
    saveError,
    canSave,
  } = props;
  const missingTime = !cannotAttend && selectedDates.size > 0 && !canSave;

  return (
    <>
      {cannotAttend ? (
        <div className="mt-4 rounded-paper-card bg-paper-card p-4">
          <p className="font-paper-title font-semibold text-paper-ink">
            이번 모임엔 못 가요
          </p>
          <p className="mt-1 text-[13px] text-paper-soft">
            아래 저장을 누르면 못 가는 것으로 응답해요. 응답은 세어져요.
          </p>
        </div>
      ) : (
        summary.items.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="고른 날">
            {summary.items.map((item, index) => {
              const date = summary.dates[index];
              return (
                <li key={item}>
                  <button
                    type="button"
                    aria-label={`${item} 빼기`}
                    onClick={() => date && props.onToggleDate(date)}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-paper-pill bg-(--mc) px-3 py-1 font-paper-title text-[13px] font-medium text-(--on) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
                  >
                    {item}
                    <span aria-hidden>&times;</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )
      )}

      <div className="mt-4 text-center">
        <CannotAttendLink
          cannotAttend={cannotAttend}
          onChange={props.onCannotAttend}
        />
      </div>

      <PaperDialog
        open={!!activeDateInfo && !cannotAttend}
        onClose={props.onClearActive}
        title={activeDateInfo ? dayTitle(activeDateInfo) : ""}
      >
        {activeDateInfo && (
          <div className="space-y-5">
            <VoteDayPicker
              info={activeDateInfo}
              pollType={pollType}
              weekdayTime={weekdayTime}
              hours={hours}
              selected={selectedDates.has(activeDateInfo.date)}
              selectedHours={weekendHours[activeDateInfo.date] ?? new Set()}
              othersWeekday={othersWeekday[activeDateInfo.date]}
              othersHours={othersHours[activeDateInfo.date]}
              onToggleDate={() => props.onToggleDate(activeDateInfo.date)}
              onToggleHour={(hour) =>
                props.onToggleHour(activeDateInfo.date, hour)
              }
              showTitle={false}
            />
            <PaperButton className="w-full" onClick={props.onClearActive}>
              완료
            </PaperButton>
          </div>
        )}
      </PaperDialog>

      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-paper-line bg-paper-card px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="min-w-0 flex-1 text-sm">
          {cannotAttend ? (
            <b className="font-paper-title font-semibold">
              못 가는 것으로 저장해요
            </b>
          ) : summary.slots > 0 ? (
            <div>
              <b className="font-paper-title font-semibold">
                {summary.slots}개
              </b>{" "}
              골랐어요
            </div>
          ) : (
            <span className="text-paper-soft">날짜를 눌러 시간을 골라요</span>
          )}
          <SaveStatus
            saved={saved}
            saveError={saveError}
            hint={missingTime ? "시간을 고르지 않은 날짜가 있어요" : null}
          />
        </div>
        <PaperButton
          className="px-6"
          disabled={!canSave || saving || saved}
          onClick={props.onSave}
        >
          {saving ? "저장 중…" : "저장"}
        </PaperButton>
      </div>
    </>
  );
}
