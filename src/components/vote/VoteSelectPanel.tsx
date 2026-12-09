import type { DateInfo } from "../../types";
import type { VoteSelectionSummary } from "../../lib/vote-select";
import PaperButton from "../paper/PaperButton";
import VoteDayPicker from "./VoteDayPicker";

/** 컴퓨터 오른쪽 패널과 폰 시트·막대가 함께 쓰는 선택 상태와 동작 */
export interface VoteSelectProps {
  pollType: "online" | "offline";
  weekdayTime: string;
  hours: number[];
  activeDateInfo: DateInfo | undefined;
  selectedDates: Set<string>;
  weekendHours: Record<string, Set<number>>;
  othersWeekday: Record<string, number>;
  othersHours: Record<string, Record<number, number>>;
  summary: VoteSelectionSummary;
  cannotAttend: boolean;
  saved: boolean;
  saving: boolean;
  saveError: string | null;
  canSave: boolean;
  onToggleDate: (date: string) => void;
  onToggleHour: (date: string, hour: number) => void;
  onClearActive: () => void;
  onCannotAttend: (value: boolean) => void;
  onSave: () => void;
}

const CARD = "rounded-paper-card bg-paper-card p-4";
const TEXT_BUTTON =
  "font-paper-ui text-sm text-paper-soft underline underline-offset-[3px] hover:text-paper-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink";

export function CannotAttendLink({
  cannotAttend,
  onChange,
}: {
  cannotAttend: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!cannotAttend)}
      className={TEXT_BUTTON}
    >
      {cannotAttend ? "날짜 고르러 돌아가기" : "이번엔 못 가요"}
    </button>
  );
}

export function SaveStatus({
  saved,
  saveError,
  hint,
}: Pick<VoteSelectProps, "saved" | "saveError"> & { hint?: string | null }) {
  return (
    <>
      <p role="status" className="text-sm font-semibold text-paper-ink">
        {saved ? "저장됐어요" : ""}
      </p>
      {saveError && (
        <p role="alert" className="text-[13px] text-error">
          {saveError}
        </p>
      )}
      {hint && !saved && !saveError && (
        <p className="text-[13px] text-paper-soft">{hint}</p>
      )}
    </>
  );
}

/** 컴퓨터(md 이상): 달력 오른쪽의 고른 날 · 저장 카드 · 못 가요 */
export default function VoteSelectPanel(props: VoteSelectProps) {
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
    <div className="space-y-3">
      <div className={CARD}>
        {cannotAttend ? (
          <>
            <p className="font-paper-title text-xl font-bold text-paper-ink">
              이번 모임엔 못 가요
            </p>
            <p className="mt-1 text-[13px] text-paper-soft">
              못 가는 것으로 저장해도 응답은 세어져요.
            </p>
          </>
        ) : activeDateInfo ? (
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
          />
        ) : (
          <p className="py-4 text-center text-sm text-paper-soft">
            달력에서 날짜를 눌러 시간을 골라요
          </p>
        )}
      </div>

      <div className={`${CARD} flex items-center gap-3`}>
        <div className="min-w-0 flex-1">
          {cannotAttend ? (
            <p className="font-paper-title font-semibold text-paper-ink">
              못 가는 것으로 저장해요
            </p>
          ) : summary.items.length > 0 ? (
            <>
              <p className="font-paper-title font-semibold text-paper-ink">
                {summary.items.join(", ")}
              </p>
              <p className="text-[13px] text-paper-soft">
                {summary.slots}개 골랐어요
              </p>
            </>
          ) : (
            <p className="text-sm text-paper-soft">아직 고른 날이 없어요</p>
          )}
          <SaveStatus
            saved={saved}
            saveError={saveError}
            hint={missingTime ? "시간을 고르지 않은 날짜가 있어요" : null}
          />
        </div>
        <PaperButton
          disabled={!canSave || saving || saved}
          onClick={props.onSave}
        >
          {saving ? "저장 중…" : "저장"}
        </PaperButton>
      </div>

      <div className="text-center">
        <CannotAttendLink
          cannotAttend={cannotAttend}
          onChange={props.onCannotAttend}
        />
      </div>
    </div>
  );
}
