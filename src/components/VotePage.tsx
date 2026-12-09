import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { VotePoll, VoteResponse, PollFormData } from "../types";
import { usesHourGrid } from "../types";
import {
  getVoteResponses,
  getTotalMemberCount,
  getMemberInfo,
  upsertVoteResponse,
  createPoll,
  confirmPoll,
  updatePollMeta,
  updatePollSchedule,
  deletePoll,
  type MemberInfo,
  type UpdatePollMetaData,
  type UpdatePollScheduleData,
} from "../lib/vote";
import {
  computeVoteTally,
  computeWeekdayVotes,
  computeHourGridVotes,
  computeWeekendHourVotes,
} from "../lib/vote-tally";
import { clockTime, parseCalendarDate } from "../lib/calendar-date";
import { buildVoteDates, voteDateInfo } from "../lib/vote-dates";
import VoteCalendar from "./vote/VoteCalendar";
import TallyPopup, { type ClosePhase } from "./vote/TallyPopup";
import VoteResult from "./vote/VoteResult";
import {
  EmptyState,
  PresetSelect,
  PollForm,
  EditPollModal,
  type PollType,
} from "./vote/PollAdmin";

// --- 투표 UI 상태 (useReducer) ---

interface VoteState {
  selectedDates: Set<string>;
  weekendHours: Record<string, Set<number>>;
  activeDate: string | null;
  saved: boolean;
  saveError: string | null;
  cannotAttend: boolean;
}

type VoteAction =
  | { type: "TOGGLE_DATE"; date: string }
  | { type: "TOGGLE_HOUR"; date: string; hour: number }
  | { type: "SET_ACTIVE_DATE"; date: string | null }
  | { type: "MARK_SAVED" }
  | { type: "MARK_UNSAVED" }
  | { type: "SET_SAVE_ERROR"; error: string | null }
  | { type: "SET_CANNOT_ATTEND"; value: boolean }
  | {
      type: "RESTORE";
      selectedDates: Set<string>;
      weekendHours: Record<string, Set<number>>;
      activeDate: string | null;
      cannotAttend: boolean;
    };

function voteReducer(state: VoteState, action: VoteAction): VoteState {
  switch (action.type) {
    case "TOGGLE_DATE": {
      const next = new Set(state.selectedDates);
      if (next.has(action.date)) {
        next.delete(action.date);
      } else {
        next.add(action.date);
      }
      return {
        ...state,
        selectedDates: next,
        activeDate: action.date,
        cannotAttend: false,
        saved: false,
        saveError: null,
      };
    }
    case "TOGGLE_HOUR": {
      const cur = state.weekendHours[action.date]
        ? new Set(state.weekendHours[action.date])
        : new Set<number>();
      if (cur.has(action.hour)) cur.delete(action.hour);
      else cur.add(action.hour);
      const nextDates = new Set(state.selectedDates);
      nextDates.add(action.date);
      return {
        ...state,
        selectedDates: nextDates,
        weekendHours: { ...state.weekendHours, [action.date]: cur },
        cannotAttend: false,
        saved: false,
        saveError: null,
      };
    }
    case "SET_ACTIVE_DATE":
      return { ...state, activeDate: action.date };
    case "MARK_SAVED":
      return { ...state, saved: true, saveError: null };
    case "MARK_UNSAVED":
      return { ...state, saved: false };
    case "SET_SAVE_ERROR":
      return { ...state, saveError: action.error };
    case "SET_CANNOT_ATTEND":
      return {
        ...state,
        cannotAttend: action.value,
        selectedDates: action.value ? new Set() : state.selectedDates,
        weekendHours: action.value ? {} : state.weekendHours,
        saved: false,
        saveError: null,
      };
    case "RESTORE":
      return {
        ...state,
        selectedDates: action.selectedDates,
        weekendHours: action.weekendHours,
        activeDate: action.activeDate,
        cannotAttend: action.cannotAttend,
        saved: true,
        saveError: null,
      };
    default:
      return state;
  }
}

const initialVoteState: VoteState = {
  selectedDates: new Set(),
  weekendHours: {},
  activeDate: null,
  saved: false,
  saveError: null,
  cannotAttend: false,
};

// ---

type CreateStep = "preset" | "form";

interface Props {
  memberId: string;
  poll: VotePoll | null;
  onPollChange: (poll: VotePoll | null) => void;
  isAdmin: boolean;
}

export default function VotePage({
  memberId,
  poll,
  onPollChange,
  isAdmin,
}: Props) {
  const [responses, setResponses] = useState<VoteResponse[]>([]);
  const [totalMembers, setTotalMembers] = useState(0);
  const [memberNicknames, setMemberNicknames] = useState<
    Record<string, MemberInfo>
  >({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const [createStep, setCreateStep] = useState<CreateStep | null>(null);
  const [pollType, setPollType] = useState<PollType>("online");

  const [closePhase, setClosePhase] = useState<ClosePhase | null>(null);
  const [confirmedDate, setConfirmedDate] = useState<{
    date: string;
    time: string;
  } | null>(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [voteState, dispatch] = useReducer(voteReducer, initialVoteState);
  const {
    selectedDates,
    weekendHours,
    activeDate,
    saved,
    saveError,
    cannotAttend,
  } = voteState;

  const initializedRef = useRef(false);

  // useMemo는 early return 전에 반드시 호출되어야 함 (hooks 순서 고정)
  const { date_from, date_to, dates: candidateDates } = poll ?? {};
  const dates = useMemo(
    () =>
      date_from === undefined || date_to === undefined
        ? []
        : buildVoteDates(date_from, date_to, candidateDates),
    [date_from, date_to, candidateDates],
  );
  const voteTally = useMemo(
    () =>
      poll ? computeVoteTally(responses, dates, poll, memberNicknames) : [],
    [responses, dates, poll, memberNicknames],
  );

  useEffect(() => {
    async function load() {
      setLoading(true);
      setLoadError(null);

      if (!poll) {
        setLoading(false);
        return;
      }

      try {
        const [allResponses, memberCount, nicknames] = await Promise.all([
          getVoteResponses(poll.id, dates),
          getTotalMemberCount(),
          getMemberInfo(),
        ]);

        setResponses(allResponses);
        setTotalMembers(memberCount);
        setMemberNicknames(nicknames);

        if (!initializedRef.current) {
          initializedRef.current = true;
          const mine = allResponses.find((r) => r.member_id === memberId);
          if (mine) {
            const restoredDates = new Set(
              mine.selected_dates.map((s) => s.date),
            );
            const restoredHours: Record<string, Set<number>> = {};
            for (const s of mine.selected_dates) {
              const info = dates.find((d) => d.date === s.date);
              if (
                info &&
                usesHourGrid(info.isWeekend, poll.type) &&
                s.hours.length > 0
              ) {
                restoredHours[s.date] = new Set(s.hours);
              }
            }
            dispatch({
              type: "RESTORE",
              selectedDates: restoredDates,
              weekendHours: restoredHours,
              activeDate: null,
              cannotAttend: mine.cannot_attend,
            });
          }
        }
      } catch {
        setLoadError("데이터를 불러오지 못했어요. 새로고침해주세요.");
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [dates, memberId, poll]);

  if (loading) {
    return (
      <div className="py-20 text-center">
        <p className="text-muted">불러오는 중...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="py-20 text-center">
        <p role="alert" className="text-sm text-error">
          {loadError}
        </p>
      </div>
    );
  }

  const handleCreatePoll = async (data: PollFormData) => {
    setCreating(true);
    const { poll: newPoll, error } = await createPoll({
      type: pollType,
      location: data.location,
      date_from: data.dateFrom,
      date_to: data.dateTo,
      dates: data.dates,
      time_weekday: data.timeWeekday,
      time_start: data.timeStart,
      time_end: data.timeEnd,
      vote_deadline: data.voteDeadline,
    });
    if (!error && newPoll) {
      onPollChange(newPoll);
      setCreateStep(null);
    }
    setCreating(false);
  };

  // --- 새 일정 만들기 플로우 ---
  if (createStep === "preset") {
    return (
      <div className="py-12 px-6">
        <PresetSelect
          onSelect={(type) => {
            setPollType(type);
            setCreateStep("form");
          }}
          onBack={() => setCreateStep(null)}
        />
      </div>
    );
  }
  if (createStep === "form") {
    return (
      <div className="py-12 px-6">
        <PollForm
          pollType={pollType}
          onBack={() => setCreateStep("preset")}
          onSubmit={(data) => void handleCreatePoll(data)}
          disabled={creating}
        />
      </div>
    );
  }

  if (!poll) {
    return (
      <div className="py-20">
        <EmptyState onStart={() => setCreateStep("preset")} />
      </div>
    );
  }

  const handleDeletePoll = async () => {
    setDeleting(true);
    setDeleteError(null);
    const { error } = await deletePoll(poll.id);
    setDeleting(false);
    if (error) {
      setDeleteError("삭제에 실패했어요. 다시 시도해주세요.");
      return;
    }
    setDeleteConfirmOpen(false);
    onPollChange(null);
  };

  const handleUpdateMeta = async (data: UpdatePollMetaData) => {
    const { error } = await updatePollMeta(poll.id, data);
    if (!error) {
      onPollChange({ ...poll, ...data } as typeof poll);
      setEditModalOpen(false);
    }
  };

  const handleUpdateSchedule = async (data: UpdatePollScheduleData) => {
    const fromDate = parseCalendarDate(data.date_from);
    if (!fromDate) return;
    const year = fromDate.getUTCFullYear();
    const month = fromDate.getUTCMonth() + 1;
    const { error } = await updatePollSchedule(poll.id, data);
    if (!error) {
      onPollChange({
        ...poll,
        ...data,
        year,
        month,
        session: `${year}-${String(month).padStart(2, "0")}`,
      });
      setEditModalOpen(false);
    }
  };

  // --- 활성 poll ---
  const weekdayTime = clockTime(poll.time_weekday) ?? "22:00";
  const startTime = clockTime(poll.time_start);
  const endTime = clockTime(poll.time_end);
  const startHour = Number(startTime?.slice(0, 2));
  const endHour = Number(endTime?.slice(0, 2));
  const weekendHourRange =
    startTime && endTime
      ? Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i)
      : [];
  const spansMonths =
    dates[0]?.date.slice(0, 7) !== dates.at(-1)?.date.slice(0, 7);
  const otherResponses = responses.filter((r) => r.member_id !== memberId);
  // 오른쪽 패널 "다른 멤버 응답" 표시용 (나 제외)
  const weekdayVotes = computeWeekdayVotes(otherResponses, dates, poll.type);
  const weekendHourVotes = computeWeekendHourVotes(
    otherResponses,
    dates,
    weekendHourRange,
    poll.type,
  );
  // 달력 셀 인원 표시용 (나 포함 전체)
  const allWeekdayVotes = computeWeekdayVotes(responses, dates, poll.type);
  const allHourGridVotes = computeHourGridVotes(responses, dates, poll.type);

  const respondedCount = new Set(responses.map((r) => r.member_id)).size;
  const cannotAttendCount = responses.filter((r) => r.cannot_attend).length;
  const activeDateInfo = dates.find((d) => d.date === activeDate);
  const activeDateHourVotes = activeDateInfo
    ? weekendHourVotes[activeDateInfo.date]
    : undefined;
  const maxVoteCount =
    Object.keys(allWeekdayVotes).length > 0
      ? Math.max(...Object.values(allWeekdayVotes))
      : 0;

  const getSummaryLines = () =>
    dates
      .filter((d) => selectedDates.has(d.date))
      .map((d) => {
        if (!usesHourGrid(d.isWeekend, poll.type))
          return `${spansMonths ? `${d.month}월 ` : ""}${d.day}일 (${d.dayName}) ${weekdayTime}`;
        const h = weekendHours[d.date];
        const hList =
          h && h.size > 0
            ? [...h]
                .sort((a, b) => a - b)
                .map((hr) => `${hr}시`)
                .join(" · ")
            : "시간 미선택";
        return `${spansMonths ? `${d.month}월 ` : ""}${d.day}일 (${d.dayName}) — ${hList}`;
      });

  const canSave =
    cannotAttend ||
    (() => {
      if (selectedDates.size === 0) return false;
      for (const date of selectedDates) {
        const info = dates.find((d) => d.date === date);
        if (
          info &&
          usesHourGrid(info.isWeekend, poll.type) &&
          (weekendHours[date]?.size ?? 0) === 0
        )
          return false;
      }
      return true;
    })();

  const handleSave = async () => {
    setSaving(true);
    dispatch({ type: "SET_SAVE_ERROR", error: null });
    const { error } = await upsertVoteResponse(
      poll.id,
      memberId,
      selectedDates,
      weekendHours,
      dates,
      poll,
      cannotAttend,
    );
    if (error) {
      dispatch({
        type: "SET_SAVE_ERROR",
        error: "저장에 실패했어요. 다시 시도해주세요.",
      });
    } else {
      dispatch({ type: "MARK_SAVED" });
      try {
        setResponses(await getVoteResponses(poll.id, dates));
      } catch {
        setLoadError("응답은 저장했지만 득표 현황을 불러오지 못했어요.");
      }
    }
    setSaving(false);
  };

  const handleConfirm = async () => {
    if (!confirmedDate) return;
    setConfirming(true);
    const dateStr = confirmedDate.date;
    const tallyTime = confirmedDate.time;
    const { error } = await confirmPoll(poll.id, dateStr, tallyTime);
    if (!error) {
      onPollChange({
        ...poll,
        status: "confirmed",
        confirmed_date: dateStr,
        confirmed_time: tallyTime,
      });
      setClosePhase(null);
      setConfirmedDate(null);
    }
    setConfirming(false);
  };

  const pollDate = voteDateInfo(poll.date_from);
  const year = pollDate ? Number(pollDate.date.slice(0, 4)) : null;
  const month = pollDate?.month;
  const monthKO = year && month ? `${year}년 ${month}월` : "";
  const retroMonth = month === 1 ? 12 : (month ?? 1) - 1;
  const retroYear = year && month === 1 ? year - 1 : year;
  const sessionLabel =
    month && retroYear
      ? `${month}월에 하는 ${retroYear}년 ${retroMonth}월 회고`
      : "";

  const confirmedTime = clockTime(poll.confirmed_time);
  const confirmedTallyItem = voteTally.find(
    (item) =>
      item.date === poll.confirmed_date &&
      (!poll.confirmed_time || item.time === confirmedTime),
  );

  const deadline = voteDateInfo(poll.vote_deadline);
  const deadlineLabel = deadline
    ? `${deadline.month}월 ${deadline.day}일(${deadline.dayName})`
    : null;

  return (
    <div className="min-h-screen bg-surface-card">
      {/* 헤더 */}
      <div className="bg-canvas border-b border-hairline-soft px-4 py-3 md:px-6 md:py-4">
        <div className="max-w-3xl mx-auto flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-muted uppercase tracking-widest">
              {sessionLabel}
            </span>
            <h1 className="text-lg font-black text-ink mt-0.5">일정 조율</h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end flex-shrink-0">
            <span className="text-xs text-muted bg-surface-soft rounded-full px-3 py-1.5">
              {respondedCount}/{totalMembers}명
            </span>
            {poll.status === "open" && closePhase === null && (
              <>
                <button
                  onClick={() => setEditModalOpen(true)}
                  className="hidden md:inline-flex text-xs text-muted border border-hairline rounded-full px-3 py-1.5 hover:border-hairline hover:text-ink transition-all"
                >
                  수정
                </button>
                {isAdmin && (
                  <button
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="inline-flex text-xs text-muted-soft border border-hairline rounded-full px-3 py-1.5 hover:border-red-200 hover:text-red-500 transition-all"
                  >
                    삭제
                  </button>
                )}
                <button
                  onClick={() => setClosePhase("tally")}
                  className="text-xs text-muted border border-hairline rounded-full px-3 py-1.5 hover:border-hairline hover:text-ink transition-all"
                >
                  현황 보기
                </button>
              </>
            )}
            {poll.status === "confirmed" && (
              <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 rounded-full px-3 py-1.5">
                확정됨
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-4 md:px-6 md:py-6">
        {poll.status === "confirmed" ? (
          <VoteResult
            poll={poll}
            confirmedTallyItem={confirmedTallyItem ?? undefined}
            memberNicknames={memberNicknames}
            isAdmin={isAdmin}
            onCreateNext={() => setCreateStep("preset")}
            onEdit={() => setEditModalOpen(true)}
            onDelete={() => setDeleteConfirmOpen(true)}
          />
        ) : (
          /* 투표 중 화면 */
          <>
            <p className="text-xs text-muted mb-5">
              {poll.type === "offline"
                ? "가능한 날짜를 선택하고 시작 시간을 골라주세요."
                : `가능한 날짜를 선택하세요. 평일은 ${weekdayTime}, 주말은 시간도 선택해주세요.`}
              {deadlineLabel && (
                <span className="font-semibold text-body">
                  {" "}
                  {deadlineLabel}까지 투표해주세요.
                </span>
              )}
            </p>

            {/* 메인 레이아웃: 모바일 1열 / 데스크톱 2열 */}
            <div className="md:grid md:grid-cols-[1fr_1.15fr] md:gap-6 md:items-start">
              {/* 왼쪽: 달력 */}
              <VoteCalendar
                poll={poll}
                dates={dates}
                selectedDates={selectedDates}
                activeDate={activeDate}
                allWeekdayVotes={allWeekdayVotes}
                allHourGridVotes={allHourGridVotes}
                maxVoteCount={maxVoteCount}
                onToggleDate={(date) => dispatch({ type: "TOGGLE_DATE", date })}
              />

              {/* 오른쪽(데스크톱): 선택 날짜 상세 패널 + 저장 카드 */}
              <div className="hidden md:block space-y-4">
                {activeDateInfo && !cannotAttend ? (
                  <div className="bg-canvas rounded-[12px] border border-hairline overflow-hidden">
                    {/* 날짜 헤더 */}
                    <div className="px-5 py-4 border-b border-hairline-soft flex items-center justify-between">
                      <div>
                        <p className="text-xs text-muted mb-0.5">선택한 날짜</p>
                        <p className="text-lg font-black text-ink">
                          {activeDateInfo.month}월 {activeDateInfo.day}일 (
                          {activeDateInfo.dayName})
                        </p>
                        <p className="text-xs text-muted mt-0.5">
                          {activeDateInfo.isWeekend ? "주말" : "평일"}
                        </p>
                      </div>
                      {!usesHourGrid(activeDateInfo.isWeekend, poll.type) &&
                        weekdayVotes[activeDateInfo.date] !== undefined && (
                          <div className="text-right">
                            <p className="text-xs text-muted mb-1">
                              다른 멤버 응답
                            </p>
                            <p className="text-xl font-black text-ink">
                              {weekdayVotes[activeDateInfo.date]}
                              <span className="text-sm font-normal text-muted">
                                /{totalMembers - 1}명
                              </span>
                            </p>
                            <p className="text-xs text-muted">
                              {weekdayTime} 가능
                            </p>
                          </div>
                        )}
                    </div>

                    <div className="p-5">
                      {usesHourGrid(activeDateInfo.isWeekend, poll.type) ? (
                        /* 시간 그리드: 시작 시간 복수 선택 */
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <p className="text-xs font-semibold text-muted">
                              참여 가능한 시작 시간
                            </p>
                            <p className="text-xs text-muted">
                              {startTime && endTime
                                ? `${startTime} ~ ${endTime}`
                                : "시간 미정"}
                            </p>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5 mb-3">
                            {weekendHourRange.map((hour) => {
                              const mySelected =
                                weekendHours[activeDateInfo.date]?.has(hour) ??
                                false;
                              const othersCount =
                                weekendHourVotes[activeDateInfo.date]?.[hour] ??
                                0;
                              return (
                                <button
                                  key={hour}
                                  onClick={() =>
                                    dispatch({
                                      type: "TOGGLE_HOUR",
                                      date: activeDateInfo.date,
                                      hour,
                                    })
                                  }
                                  className={`py-2 rounded-lg text-xs font-medium transition-all ${
                                    mySelected
                                      ? "bg-primary text-white"
                                      : "bg-surface-card text-muted hover:bg-surface-soft border border-hairline"
                                  }`}
                                >
                                  <span>{hour}시</span>
                                  {othersCount > 0 && (
                                    <span
                                      className={`block text-[9px] ${mySelected ? "text-white/60" : "text-muted"}`}
                                    >
                                      {othersCount}명
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {selectedDates.has(activeDateInfo.date) && (
                            <button
                              onClick={() =>
                                dispatch({
                                  type: "TOGGLE_DATE",
                                  date: activeDateInfo.date,
                                })
                              }
                              className="text-xs text-muted underline underline-offset-2 hover:text-ink"
                            >
                              이 날짜 선택 해제
                            </button>
                          )}
                        </div>
                      ) : (
                        /* 평일: 고정 시간 토글 */
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <div>
                              <p className="text-sm font-semibold text-ink">
                                {weekdayTime} 시작
                              </p>
                              <p className="text-xs text-muted mt-0.5">
                                평일은 {weekdayTime} 시작으로 고정
                              </p>
                            </div>
                            {weekdayVotes[activeDateInfo.date] !==
                              undefined && (
                              <span className="text-xs text-muted">
                                다른 멤버 {weekdayVotes[activeDateInfo.date]}명
                                가능
                              </span>
                            )}
                          </div>
                          <button
                            onClick={() =>
                              dispatch({
                                type: "TOGGLE_DATE",
                                date: activeDateInfo.date,
                              })
                            }
                            className={`w-full py-3 rounded-[8px] text-sm font-semibold transition-all border-2 ${
                              selectedDates.has(activeDateInfo.date)
                                ? "border-primary bg-primary text-white"
                                : "border-hairline bg-canvas text-ink hover:border-hairline"
                            }`}
                          >
                            {selectedDates.has(activeDateInfo.date)
                              ? `✓ ${weekdayTime} 가능`
                              : `${weekdayTime} 가능으로 표시`}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ) : !cannotAttend ? (
                  <div className="bg-canvas rounded-[12px] border border-dashed border-hairline p-8 text-center">
                    <p className="text-sm text-muted">
                      달력에서 날짜를 선택하세요
                    </p>
                  </div>
                ) : null}

                {/* 선택 요약 + 저장 카드 */}
                {(cannotAttend || selectedDates.size > 0) && (
                  <div className="bg-canvas rounded-[12px] border border-hairline p-5">
                    {cannotAttend ? (
                      saved ? (
                        <div className="text-center py-2">
                          <p className="text-sm font-bold text-ink mb-1">
                            ✓ 참여 불가로 저장됐어요
                          </p>
                          <p className="text-xs text-muted mt-1">
                            응답 완료로 카운트됩니다
                          </p>
                          <button
                            onClick={() => dispatch({ type: "MARK_UNSAVED" })}
                            className="mt-3 text-xs text-muted underline"
                          >
                            수정하기
                          </button>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs font-semibold text-muted mb-1">
                            이번 일정에 참여하기 어려워요
                          </p>
                          <p className="text-xs text-muted mb-4">
                            불참으로 저장해도 응답 완료로 카운트됩니다.
                          </p>
                          {saveError && (
                            <p className="text-xs text-red-500 mb-2">
                              {saveError}
                            </p>
                          )}
                          <button
                            onClick={() => void handleSave()}
                            disabled={saving}
                            className="w-full py-2.5 bg-primary text-white text-sm font-semibold rounded-[8px] hover:bg-primary/90 transition-colors disabled:opacity-50"
                          >
                            {saving ? "저장 중..." : "참여 불가로 저장하기"}
                          </button>
                          <button
                            onClick={() =>
                              dispatch({
                                type: "SET_CANNOT_ATTEND",
                                value: false,
                              })
                            }
                            className="mt-2 w-full text-xs text-muted underline"
                          >
                            날짜 선택으로 돌아가기
                          </button>
                        </div>
                      )
                    ) : (
                      <>
                        <p className="text-xs font-semibold text-muted mb-3">
                          내 가능 일정 요약
                        </p>
                        {saved ? (
                          <div className="text-center py-2">
                            <p className="text-sm font-bold text-ink mb-1">
                              ✓ 저장됐어요
                            </p>
                            <div className="space-y-1">
                              {getSummaryLines().map((line, i) => (
                                <p key={i} className="text-xs text-muted">
                                  {line}
                                </p>
                              ))}
                            </div>
                            <button
                              onClick={() => dispatch({ type: "MARK_UNSAVED" })}
                              className="mt-3 text-xs text-muted underline"
                            >
                              수정하기
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="space-y-1 mb-4">
                              {getSummaryLines().map((line, i) => (
                                <p key={i} className="text-xs text-muted">
                                  {line}
                                </p>
                              ))}
                            </div>
                            {saveError && (
                              <p className="text-xs text-red-500 mb-2">
                                {saveError}
                              </p>
                            )}
                            {!canSave && (
                              <p className="text-xs text-muted mb-2">
                                시간을 선택하지 않은 날짜가 있어요
                              </p>
                            )}
                            <button
                              onClick={() => void handleSave()}
                              disabled={!canSave || saving}
                              className="w-full py-2.5 bg-primary text-white text-sm font-semibold rounded-[8px] hover:bg-primary/90 transition-colors disabled:opacity-50"
                            >
                              {saving ? "저장 중..." : "저장하기"}
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* 참여 불가 버튼 */}
                {!cannotAttend && !saved && (
                  <button
                    onClick={() =>
                      dispatch({ type: "SET_CANNOT_ATTEND", value: true })
                    }
                    className="w-full py-3 border border-dashed border-hairline rounded-[12px] text-xs text-muted hover:border-hairline hover:text-ink transition-all"
                  >
                    이번에 참여 불가
                  </button>
                )}
              </div>
            </div>

            {/* 모바일 전용: 선택 칩 */}
            {selectedDates.size > 0 && !cannotAttend && (
              <div className="md:hidden flex flex-wrap gap-2 mt-3">
                {dates
                  .filter((d) => selectedDates.has(d.date))
                  .map((d) => {
                    const hrs = weekendHours[d.date];
                    const hourLabel = usesHourGrid(d.isWeekend, poll.type)
                      ? hrs && hrs.size > 0
                        ? [...hrs]
                            .sort((a, b) => a - b)
                            .map((h) => `${h}시`)
                            .join("·")
                        : "시간 미선택"
                      : weekdayTime;
                    return (
                      <div
                        key={d.date}
                        className="flex items-center gap-1.5 bg-primary text-white rounded-full px-3 py-1.5 text-xs"
                      >
                        <span>
                          {spansMonths && `${d.month}월 `}
                          {d.day}일 ({d.dayName})
                        </span>
                        <span className="text-white/60 text-[10px]">
                          {hourLabel}
                        </span>
                        <button
                          onClick={() =>
                            dispatch({ type: "TOGGLE_DATE", date: d.date })
                          }
                          className="text-white/60 ml-0.5"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
              </div>
            )}

            {/* 모바일 전용: 참석 불가 상태 카드 */}
            {cannotAttend && (
              <div className="md:hidden mt-4 bg-canvas rounded-[12px] border border-hairline p-4">
                <p className="text-sm font-semibold text-ink mb-1">
                  이번 일정에 참여하기 어려워요
                </p>
                <p className="text-xs text-muted">
                  아래 버튼으로 저장하거나 날짜 선택으로 돌아갈 수 있어요.
                </p>
              </div>
            )}

            {/* 모바일 전용: 바텀시트 딤 오버레이 */}
            {activeDateInfo && !cannotAttend && (
              <div
                className="md:hidden fixed inset-0 bg-ink/30 z-30"
                onClick={() =>
                  dispatch({ type: "SET_ACTIVE_DATE", date: null })
                }
              />
            )}

            {/* 모바일 전용: 바텀시트 */}
            {activeDateInfo && !cannotAttend && (
              <div
                className="md:hidden fixed left-0 right-0 bg-canvas rounded-t-3xl shadow-2xl ring-1 ring-hairline/60 z-40"
                style={{ bottom: 68 }}
              >
                {/* 드래그 핸들 */}
                <div className="flex justify-center pt-3 pb-1">
                  <div className="w-10 h-1 rounded-full bg-hairline" />
                </div>

                <div className="px-4 pt-2 pb-4">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-base font-black text-ink">
                        {activeDateInfo.month}월 {activeDateInfo.day}일 (
                        {activeDateInfo.dayName})
                      </p>
                      <p className="text-[10px] text-muted mt-0.5">
                        {activeDateInfo.isWeekend ? "주말" : "평일"}
                        {usesHourGrid(activeDateInfo.isWeekend, poll.type) &&
                          activeDateHourVotes &&
                          Object.keys(activeDateHourVotes).length > 0 && (
                            <span>
                              {" "}
                              · 다른 멤버{" "}
                              {
                                otherResponses.filter((r) =>
                                  r.selected_dates.some(
                                    (s) => s.date === activeDateInfo.date,
                                  ),
                                ).length
                              }
                              명 응답
                            </span>
                          )}
                        {!usesHourGrid(activeDateInfo.isWeekend, poll.type) &&
                          weekdayVotes[activeDateInfo.date] !== undefined && (
                            <span>
                              {" "}
                              · 다른 멤버 {weekdayVotes[activeDateInfo.date]}명
                              응답
                            </span>
                          )}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        dispatch({ type: "SET_ACTIVE_DATE", date: null })
                      }
                      className="w-7 h-7 rounded-full bg-surface-soft flex items-center justify-center text-muted text-xs"
                    >
                      ✕
                    </button>
                  </div>

                  {usesHourGrid(activeDateInfo.isWeekend, poll.type) ? (
                    <>
                      <p className="text-[11px] font-semibold text-muted mb-2.5">
                        참여 가능한 시작 시간을 선택하세요
                      </p>
                      <div className="grid grid-cols-4 gap-1.5 mb-4">
                        {weekendHourRange.map((hour) => {
                          const mySelected =
                            weekendHours[activeDateInfo.date]?.has(hour) ??
                            false;
                          const othersCount =
                            weekendHourVotes[activeDateInfo.date]?.[hour] ?? 0;
                          return (
                            <button
                              key={hour}
                              onClick={() =>
                                dispatch({
                                  type: "TOGGLE_HOUR",
                                  date: activeDateInfo.date,
                                  hour,
                                })
                              }
                              className={`rounded-[8px] py-2.5 text-[11px] font-semibold flex flex-col items-center gap-0.5 border ${
                                mySelected
                                  ? "bg-primary text-white border-transparent"
                                  : "border-hairline text-muted"
                              }`}
                            >
                              <span>{hour}시</span>
                              {othersCount > 0 && (
                                <span
                                  className={`text-[9px] ${mySelected ? "text-white/60" : "text-blue-400"}`}
                                >
                                  {othersCount}명
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="mb-4">
                      <button
                        onClick={() =>
                          dispatch({
                            type: "TOGGLE_DATE",
                            date: activeDateInfo.date,
                          })
                        }
                        className={`w-full py-3 rounded-[8px] text-sm font-semibold transition-all border-2 ${
                          selectedDates.has(activeDateInfo.date)
                            ? "border-primary bg-primary text-white"
                            : "border-hairline bg-canvas text-ink"
                        }`}
                      >
                        {selectedDates.has(activeDateInfo.date)
                          ? `✓ ${weekdayTime} 가능`
                          : `${weekdayTime} 가능으로 표시`}
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() =>
                      dispatch({ type: "SET_ACTIVE_DATE", date: null })
                    }
                    className="w-full bg-primary text-white rounded-[12px] py-3 text-sm font-bold"
                  >
                    완료
                  </button>
                </div>
              </div>
            )}

            {/* 모바일 전용: 하단 고정 액션바 */}
            <div className="md:hidden fixed bottom-0 left-0 right-0 bg-canvas border-t border-hairline px-4 py-3 z-30 flex gap-2">
              {saveError ? (
                <p className="absolute -top-6 left-4 text-xs text-red-500">
                  {saveError}
                </p>
              ) : (
                !saved &&
                !cannotAttend &&
                selectedDates.size > 0 &&
                !canSave && (
                  <p className="absolute -top-6 left-4 text-xs text-muted">
                    시간을 선택하지 않은 날짜가 있어요
                  </p>
                )
              )}
              {saved ? (
                <div className="flex-1 flex items-center justify-between px-1">
                  <p className="text-sm font-semibold text-ink">✓ 저장됐어요</p>
                  <button
                    onClick={() => dispatch({ type: "MARK_UNSAVED" })}
                    className="text-xs text-muted underline"
                  >
                    수정하기
                  </button>
                </div>
              ) : cannotAttend ? (
                <>
                  <button
                    onClick={() =>
                      dispatch({ type: "SET_CANNOT_ATTEND", value: false })
                    }
                    className="flex-1 border border-hairline text-muted rounded-[12px] py-2.5 text-sm font-medium"
                  >
                    날짜 선택으로
                  </button>
                  <button
                    onClick={() => void handleSave()}
                    disabled={saving}
                    className="flex-[2] bg-primary text-white rounded-[12px] py-2.5 text-sm font-bold disabled:opacity-50"
                  >
                    {saving ? "저장 중..." : "참여 불가로 저장"}
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() =>
                      dispatch({ type: "SET_CANNOT_ATTEND", value: true })
                    }
                    className="flex-1 border border-hairline text-muted rounded-[12px] py-2.5 text-sm font-medium"
                  >
                    참석 불가
                  </button>
                  <button
                    onClick={() => void handleSave()}
                    disabled={!canSave || saving}
                    className="flex-[2] bg-primary text-white rounded-[12px] py-2.5 text-sm font-bold disabled:opacity-40"
                  >
                    {saving ? "저장 중..." : "저장하기"}
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* 득표 현황 팝업 + 날짜 확정 모달 */}
      {closePhase && (
        <TallyPopup
          closePhase={closePhase}
          onSetClosePhase={setClosePhase}
          voteTally={voteTally}
          totalMembers={totalMembers}
          respondedCount={respondedCount}
          cannotAttendCount={cannotAttendCount}
          monthKO={monthKO}
          confirmedDate={confirmedDate}
          onSelectConfirmedDate={setConfirmedDate}
          confirming={confirming}
          onConfirm={() => void handleConfirm()}
        />
      )}

      {/* 수정 모달 */}
      {editModalOpen && (
        <EditPollModal
          poll={poll}
          hasVotes={responses.length > 0}
          onClose={() => setEditModalOpen(false)}
          onSaveMeta={handleUpdateMeta}
          onSaveSchedule={handleUpdateSchedule}
        />
      )}

      {/* 삭제 확인 다이얼로그 */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-canvas rounded-[12px] p-6 max-w-xs w-full shadow-xl">
            <p className="text-sm font-bold text-ink mb-1">
              일정을 삭제할까요?
            </p>
            <p className="text-xs text-muted mb-5">
              투표 응답도 함께 삭제되며 되돌릴 수 없어요.
            </p>
            {deleteError && (
              <p className="text-xs text-red-500 mb-3">{deleteError}</p>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  setDeleteError(null);
                }}
                className="flex-1 py-2.5 border border-hairline rounded-[8px] text-sm text-muted hover:border-hairline transition-colors"
              >
                취소
              </button>
              <button
                onClick={() => void handleDeletePoll()}
                disabled={deleting}
                className="flex-1 py-2.5 bg-red-500 text-white rounded-[8px] text-sm font-semibold hover:bg-red-600 transition-colors disabled:opacity-40"
              >
                {deleting ? "삭제 중..." : "삭제"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
