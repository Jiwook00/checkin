import type { TallyItem } from "../../types";
import { DEFAULT_FACE, type MemberFaceLook } from "../../lib/vote-faces";
import MemberFace from "./MemberFace";
import PaperButton from "../paper/PaperButton";
import PaperDialog from "../paper/PaperDialog";

export type ClosePhase = "tally" | "date-modal";

interface TallyPopupProps {
  // null이면 닫혀 있다. 다이얼로그는 늘 달려 있어서 닫히면 연 버튼으로 포커스가 돌아간다
  closePhase: ClosePhase | null;
  onSetClosePhase: (phase: ClosePhase | null) => void;
  voteTally: TallyItem[];
  totalMembers: number;
  respondedCount: number;
  cannotAttendCount: number;
  monthKO: string;
  // 투표한 사람의 얼굴. 없는 사람은 기본 얼굴이다
  faces: Record<string, MemberFaceLook>;
  // 이미 확정된 투표는 현황만 보여 주고 마감하기가 없다
  readOnly?: boolean;
  confirmedDate: { date: string; time: string } | null;
  onSelectConfirmedDate: (v: { date: string; time: string } | null) => void;
  confirming: boolean;
  onConfirm: () => void;
}

// 투표 달의 색(--mc, --on)은 일정 화면 바깥 div가 정해 두고 다이얼로그도 DOM 자손이라 물려받는다
const ROW =
  "flex w-full items-center gap-3 rounded-paper-field border-2 px-3 py-2.5 text-left";

function DayBadge({ item, selected }: { item: TallyItem; selected: boolean }) {
  return (
    <div
      className={`flex w-10 shrink-0 flex-col items-center leading-none ${
        selected ? "text-paper-white" : "text-(--mc)"
      }`}
    >
      <span className="font-paper-display text-[28px]">{item.day}</span>
      <span
        className={`mt-1 text-[11px] font-semibold ${
          selected ? "text-paper-white/70" : "text-paper-soft"
        }`}
      >
        {item.dayName}
      </span>
    </div>
  );
}

export function Faces({
  item,
  faces,
}: {
  item: TallyItem;
  faces: Record<string, MemberFaceLook>;
}) {
  return (
    <div className="flex">
      {item.voters.slice(0, 5).map((voter) => (
        <span
          key={voter.memberId}
          title={voter.name}
          className="-ml-1.5 block first:ml-0"
        >
          <MemberFace
            {...(faces[voter.memberId] ?? DEFAULT_FACE)}
            name={voter.name}
            size={28}
            className="block size-7"
          />
        </span>
      ))}
      {item.voters.length > 5 && (
        <span className="-ml-1.5 grid size-7 place-items-center rounded-full bg-paper-context text-[11px] font-semibold text-paper-soft ring-2 ring-paper-card">
          +{item.voters.length - 5}
        </span>
      )}
    </div>
  );
}

export default function TallyPopup({
  closePhase,
  onSetClosePhase,
  voteTally,
  totalMembers,
  respondedCount,
  cannotAttendCount,
  monthKO,
  faces,
  readOnly = false,
  confirmedDate,
  onSelectConfirmedDate,
  confirming,
  onConfirm,
}: TallyPopupProps) {
  const picking = closePhase === "date-modal";
  const empty = (
    <p className="py-4 text-center text-sm text-paper-soft">
      아직 투표 데이터가 없어요
    </p>
  );

  return (
    <PaperDialog
      open={closePhase !== null}
      onClose={() => {
        onSetClosePhase(null);
        onSelectConfirmedDate(null);
      }}
      title={picking ? "확정 날짜를 선택하세요" : "득표 현황"}
    >
      <p className="mb-4 text-[13px] leading-relaxed text-paper-soft">
        {picking ? (
          "득표 수를 참고해 최종 날짜를 골라주세요"
        ) : (
          <>
            {monthKO} · {respondedCount}/{totalMembers}명 응답 완료
            {cannotAttendCount > 0 && ` (불참 ${cannotAttendCount}명)`}
          </>
        )}
      </p>

      <div className="max-h-80 space-y-2 overflow-y-auto">
        {voteTally.length === 0
          ? empty
          : voteTally.map((item, idx) => {
              const isTop = item.count === voteTally[0]?.count;
              const key = `${item.date}-${item.time}`;
              const label = (
                <p className="font-paper-title text-[15px] font-semibold">
                  {item.month}월 {item.day}일 ({item.dayName}) {item.time}
                </p>
              );
              if (picking) {
                const selected =
                  confirmedDate?.date === item.date &&
                  confirmedDate?.time === item.time;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      onSelectConfirmedDate({
                        date: item.date,
                        time: item.time,
                      })
                    }
                    className={`${ROW} transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink ${
                      selected
                        ? "border-paper-ink bg-paper-ink text-paper-white"
                        : `bg-paper-card hover:border-paper-ink ${
                            isTop ? "border-(--mc)" : "border-paper-line"
                          }`
                    }`}
                  >
                    <DayBadge item={item} selected={selected} />
                    <div className="min-w-0 flex-1">
                      {label}
                      {isTop && !selected && (
                        <p className="mt-0.5 text-xs font-semibold text-(--mc)">
                          최다 득표
                        </p>
                      )}
                    </div>
                    <p className="shrink-0 font-paper-title text-sm font-bold tabular-nums">
                      {item.count}
                      <span
                        className={`text-xs font-normal ${selected ? "text-paper-white/70" : "text-paper-soft"}`}
                      >
                        /{totalMembers}명
                      </span>
                    </p>
                  </button>
                );
              }
              return (
                <div
                  key={key}
                  data-testid="tally-row"
                  className={`${ROW} ${
                    isTop
                      ? "border-(--mc) bg-paper-card"
                      : "border-paper-line bg-paper-card"
                  }`}
                >
                  <DayBadge item={item} selected={false} />
                  <div className="min-w-0 flex-1">
                    {label}
                    {isTop && idx === 0 && (
                      <p className="mt-0.5 text-xs font-semibold text-(--mc)">
                        최다 득표
                      </p>
                    )}
                    <div
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-context"
                    >
                      <div
                        className="h-full rounded-full bg-(--mc)"
                        style={{
                          width: `${totalMembers > 0 ? Math.min(100, (item.count / totalMembers) * 100) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <p className="font-paper-title text-sm font-bold tabular-nums">
                      {item.voters.length}
                      <span className="text-xs font-normal text-paper-soft">
                        /{totalMembers}명
                      </span>
                    </p>
                    <Faces item={item} faces={faces} />
                  </div>
                </div>
              );
            })}
      </div>

      <div className="mt-5 flex gap-2">
        {picking ? (
          <>
            <PaperButton
              variant="line"
              className="flex-1"
              onClick={() => {
                onSetClosePhase("tally");
                onSelectConfirmedDate(null);
              }}
            >
              ← 돌아가기
            </PaperButton>
            <PaperButton
              className="flex-1"
              disabled={!confirmedDate || confirming}
              onClick={onConfirm}
            >
              {confirming
                ? "확정 중..."
                : confirmedDate
                  ? "이 날짜로 확정"
                  : "날짜를 선택하세요"}
            </PaperButton>
          </>
        ) : (
          <>
            <PaperButton
              variant="line"
              className="flex-1"
              onClick={() => onSetClosePhase(null)}
            >
              닫기
            </PaperButton>
            {!readOnly && (
              <PaperButton
                className="flex-1"
                onClick={() => onSetClosePhase("date-modal")}
              >
                마감하기
              </PaperButton>
            )}
          </>
        )}
      </div>
    </PaperDialog>
  );
}
