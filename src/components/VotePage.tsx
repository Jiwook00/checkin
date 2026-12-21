import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type {
  Retrospective,
  VotePoll,
  VoteResponse,
  PollFormData,
  DateInfo,
} from "../types";
import { usesHourGrid } from "../types";
import {
  getVoteResponses,
  getTotalMemberCount,
  getMemberInfo,
  upsertVoteResponse,
  saveVoteHours,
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
import { voteFaces } from "../lib/vote-faces";
import { voteSelectionSummary } from "../lib/vote-select";
import { TIME_PICK_DATE } from "../lib/vote-time";
import { useDemoGuard } from "../hooks/useDemoGuard";
import { usePhoneWidth } from "../hooks/usePhoneWidth";
import { clockTime, parseCalendarDate } from "../lib/calendar-date";
import { buildVoteDates, voteDateInfo } from "../lib/vote-dates";
import VoteBanner from "./vote/VoteBanner";
import VoteCalendar from "./vote/VoteCalendar";
import type { CssVars } from "./record/cssVars";
import TallyPopup, { type ClosePhase } from "./vote/TallyPopup";
import VoteResult from "./vote/VoteResult";
import VoteSelectPanel, { type VoteSelectProps } from "./vote/VoteSelectPanel";
import VoteSelectPhone from "./vote/VoteSelectPhone";
import VoteTimePicker from "./vote/VoteTimePicker";
import {
  PollCreateDialog,
  EditPollDialog,
  type PollType,
} from "./vote/PollAdmin";
import EmptyState from "./paper/EmptyState";
import PaperButton from "./paper/PaperButton";
import PaperDialog from "./paper/PaperDialog";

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
      // 시간을 모두 빼면 그 날짜도 고르지 않은 것이다
      const nextDates = new Set(state.selectedDates);
      if (cur.size > 0) nextDates.add(action.date);
      else nextDates.delete(action.date);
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
      return {
        ...state,
        activeDate: action.date,
        // 날을 누르면 못 가요 상태에서 날짜 고르기로 돌아온다
        cannotAttend: action.date ? false : state.cannotAttend,
      };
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
        activeDate: action.value ? null : state.activeDate,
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

// 내 응답을 날짜 고르기 화면의 상태로 되돌린다
function restoreAction(
  mine: VoteResponse,
  dates: DateInfo[],
  pollType: VotePoll["type"],
): VoteAction {
  const weekendHours: Record<string, Set<number>> = {};
  for (const s of mine.selected_dates) {
    const info = dates.find((d) => d.date === s.date);
    if (info && usesHourGrid(info.isWeekend, pollType) && s.hours.length > 0) {
      weekendHours[s.date] = new Set(s.hours);
    }
  }
  return {
    type: "RESTORE",
    selectedDates: new Set(mine.selected_dates.map((s) => s.date)),
    weekendHours,
    activeDate: null,
    cannotAttend: mine.cannot_attend,
  };
}

// ---

type CreateStep = "preset" | "form";

interface Props {
  memberId: string;
  poll: VotePoll | null;
  onPollChange: (poll: VotePoll | null) => void;
  isAdmin: boolean;
  // 배너 얼굴: 투표한 사람의 가장 최근 글에서 가져온다 (App이 한 번만 fetch)
  articles: Retrospective[];
}

export default function VotePage({
  memberId,
  poll,
  onPollChange,
  isAdmin,
  articles,
}: Props) {
  const guard = useDemoGuard();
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
  const phone = usePhoneWidth();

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
            dispatch(restoreAction(mine, dates, poll.type));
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
    return <EmptyState kind="loading" title="불러오는 중이에요" />;
  }

  if (loadError) {
    return <EmptyState kind="error" title={loadError} />;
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

  // 투표 만들기 창은 투표가 없을 때도, 확정된 뒤 다음 회차를 만들 때도 같은 것을 쓴다
  const createDialog = (
    <PollCreateDialog
      step={createStep}
      pollType={pollType}
      creating={creating}
      onSelectType={(type) => {
        setPollType(type);
        setCreateStep("form");
      }}
      onBack={() => setCreateStep("preset")}
      onClose={() => setCreateStep(null)}
      onSubmit={(data) => void handleCreatePoll(data)}
    />
  );

  if (!poll) {
    return (
      <div className="py-8">
        <EmptyState
          kind="empty"
          title="진행 중인 일정 투표가 없어요"
          description={
            isAdmin
              ? "투표를 만들어 멤버들이 가능한 날짜를 고르게 해 보세요."
              : "관리자가 투표를 열면 여기서 가능한 날짜를 고를 수 있어요."
          }
          action={
            isAdmin ? (
              <PaperButton onClick={() => setCreateStep("preset")}>
                투표 만들기
              </PaperButton>
            ) : undefined
          }
        />
        {createDialog}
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
  const otherResponses = responses.filter((r) => r.member_id !== memberId);
  // 고른 날 패널의 "다른 멤버" 표시용 (나 제외)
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
  const maxVoteCount = Math.max(
    0,
    ...Object.values(allWeekdayVotes),
    ...Object.values(allHourGridVotes),
  );
  const summary = voteSelectionSummary({
    dates,
    selectedDates,
    weekendHours,
    pollType: poll.type,
    weekdayTime,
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
    if (guard()) return;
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

  // 시간 고르기(#367): 그 날짜 hours만 바꿔 보내고, 날짜 고르기 화면도 새 응답으로 맞춘다
  const timePickDate =
    poll.type === "offline" && dates.some((d) => d.date === TIME_PICK_DATE)
      ? TIME_PICK_DATE
      : null;
  const handleSendHours = async (hours: number[]) => {
    if (guard()) return { error: null };
    const { error } = await saveVoteHours(
      poll.id,
      memberId,
      TIME_PICK_DATE,
      hours,
    );
    if (error) return { error };
    try {
      const fresh = await getVoteResponses(poll.id, dates);
      setResponses(fresh);
      const mine = fresh.find((r) => r.member_id === memberId);
      if (mine) dispatch(restoreAction(mine, dates, poll.type));
    } catch {
      return { error: "응답은 보냈지만 현황을 불러오지 못했어요." };
    }
    return { error: null };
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

  const { year, month } = poll;
  const monthKO = `${year}년 ${month}월`;

  const confirmedTime = clockTime(poll.confirmed_time);
  const confirmedTallyItem = voteTally.find(
    (item) =>
      item.date === poll.confirmed_date &&
      (!poll.confirmed_time || item.time === confirmedTime),
  );

  // 투표한 사람마다 가장 최근 글의 얼굴. 배너와 현황 창이 함께 쓴다
  const avatarUrls = Object.fromEntries(
    Object.entries(memberNicknames).map(([id, info]) => [id, info.avatarUrl]),
  );
  const faceByMember = Object.fromEntries(
    voteFaces(
      [...responses.map((r) => r.member_id), ...Object.keys(memberNicknames)],
      articles,
      avatarUrls,
    ).map((face) => [face.memberId, face]),
  );
  const confirmed = poll.status === "confirmed";
  // 확정된 뒤에는 확정한 시간을 고른 사람이 배너에 선다
  const bannerVoterIds = confirmed
    ? (confirmedTallyItem?.voters.map((v) => v.memberId) ?? [])
    : responses.map((r) => r.member_id);
  const confirmedDateInfo = confirmed
    ? voteDateInfo(poll.confirmed_date)
    : null;

  const deadline = voteDateInfo(poll.vote_deadline);
  const deadlineLabel = deadline
    ? `${deadline.month}월 ${deadline.day}일(${deadline.dayName})`
    : null;

  const selectProps: VoteSelectProps = {
    pollType: poll.type,
    weekdayTime,
    hours: weekendHourRange,
    activeDateInfo,
    selectedDates,
    weekendHours,
    othersWeekday: weekdayVotes,
    othersHours: weekendHourVotes,
    summary,
    cannotAttend,
    saved,
    saving,
    saveError,
    canSave,
    onToggleDate: (date) => dispatch({ type: "TOGGLE_DATE", date }),
    onToggleHour: (date, hour) => dispatch({ type: "TOGGLE_HOUR", date, hour }),
    onClearActive: () => dispatch({ type: "SET_ACTIVE_DATE", date: null }),
    onCannotAttend: (value) => {
      if (!guard()) dispatch({ type: "SET_CANNOT_ATTEND", value });
    },
    onSave: () => void handleSave(),
  };

  return (
    <div
      style={
        {
          "--mc": `var(--color-month-${month})`,
          "--on": `var(--color-month-${month}-ink)`,
        } as CssVars
      }
    >
      <VoteBanner
        year={year}
        month={month}
        status={poll.status}
        deadline={deadlineLabel}
        confirmed={
          confirmed
            ? {
                date: confirmedDateInfo
                  ? `${confirmedDateInfo.month}월 ${confirmedDateInfo.day}일 (${confirmedDateInfo.dayName})`
                  : null,
                time:
                  confirmedTime ??
                  confirmedTallyItem?.time ??
                  clockTime(poll.time_weekday) ??
                  clockTime(poll.time_start),
              }
            : undefined
        }
        responded={confirmed ? bannerVoterIds.length : respondedCount}
        total={totalMembers}
        faces={voteFaces(bannerVoterIds, articles, avatarUrls).map((face) => ({
          ...face,
          nickname: memberNicknames[face.memberId]?.nickname ?? "알 수 없음",
        }))}
        onTally={() => setClosePhase("tally")}
        onEdit={
          poll.status === "open" ? () => setEditModalOpen(true) : undefined
        }
        onDelete={
          isAdmin && poll.status === "open"
            ? () => setDeleteConfirmOpen(true)
            : undefined
        }
      />

      {timePickDate && (
        <div className="pt-6">
          <VoteTimePicker
            key={poll.id}
            poll={poll}
            date={timePickDate}
            memberId={memberId}
            memberIds={Object.keys(memberNicknames)}
            members={memberNicknames}
            responses={responses}
            onSend={handleSendHours}
          />
        </div>
      )}

      <div>
        {poll.status === "confirmed" ? (
          <VoteResult
            poll={poll}
            confirmedTallyItem={confirmedTallyItem ?? undefined}
            memberNicknames={memberNicknames}
            faces={faceByMember}
            isAdmin={isAdmin}
            onCreateNext={() => setCreateStep("preset")}
            onEdit={() => setEditModalOpen(true)}
            onDelete={() => setDeleteConfirmOpen(true)}
          />
        ) : (
          /* 투표 중 화면 */
          <div className="max-md:pb-28">
            <div className="md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-start md:gap-5">
              <VoteCalendar
                poll={poll}
                dates={dates}
                selectedDates={selectedDates}
                activeDate={activeDate}
                allWeekdayVotes={allWeekdayVotes}
                allHourGridVotes={allHourGridVotes}
                maxVoteCount={maxVoteCount}
                onPickDate={(date) =>
                  dispatch({ type: "SET_ACTIVE_DATE", date })
                }
              />
              {phone ? null : <VoteSelectPanel {...selectProps} />}
            </div>
            {phone && <VoteSelectPhone {...selectProps} />}
          </div>
        )}
      </div>

      {/* 득표 현황 팝업 + 날짜 확정 모달 */}
      <TallyPopup
        closePhase={closePhase}
        onSetClosePhase={setClosePhase}
        voteTally={voteTally}
        totalMembers={totalMembers}
        respondedCount={respondedCount}
        cannotAttendCount={cannotAttendCount}
        monthKO={monthKO}
        faces={faceByMember}
        readOnly={poll.status === "confirmed"}
        confirmedDate={confirmedDate}
        onSelectConfirmedDate={setConfirmedDate}
        confirming={confirming}
        onConfirm={() => void handleConfirm()}
      />

      {/* 수정 창 */}
      <EditPollDialog
        open={editModalOpen}
        poll={poll}
        hasVotes={responses.length > 0}
        onClose={() => setEditModalOpen(false)}
        onSaveMeta={handleUpdateMeta}
        onSaveSchedule={handleUpdateSchedule}
      />

      {createDialog}

      {/* 삭제 확인 창 */}
      <PaperDialog
        open={deleteConfirmOpen}
        onClose={() => {
          setDeleteConfirmOpen(false);
          setDeleteError(null);
        }}
        title="일정을 삭제할까요?"
      >
        <p className="mb-5 text-sm leading-relaxed text-paper-soft">
          투표 응답도 함께 삭제되며 되돌릴 수 없어요.
        </p>
        {deleteError && (
          <p role="alert" className="mb-3 text-[13px] text-error">
            {deleteError}
          </p>
        )}
        <div className="flex gap-2">
          <PaperButton
            className="flex-1"
            onClick={() => {
              setDeleteConfirmOpen(false);
              setDeleteError(null);
            }}
          >
            취소
          </PaperButton>
          <PaperButton
            variant="line"
            className="flex-1 text-error!"
            onClick={() => void handleDeletePoll()}
            disabled={deleting}
          >
            {deleting ? "삭제 중..." : "삭제"}
          </PaperButton>
        </div>
      </PaperDialog>
    </div>
  );
}
