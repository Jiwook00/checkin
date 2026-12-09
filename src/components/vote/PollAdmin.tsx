import { useState } from "react";
import type { PollFormData, VotePoll } from "../../types";
import { DAY_NAMES } from "../../types";
import type {
  UpdatePollMetaData,
  UpdatePollScheduleData,
} from "../../lib/vote";
import PaperButton from "../paper/PaperButton";
import PaperDialog from "../paper/PaperDialog";
import PaperField from "../paper/PaperField";

export type PollType = "online" | "offline";

// --- 날짜 유틸 ---

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function ymd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

// 현재 달 기준 범위 모드 기본값
// - 온라인: 1~10일
// - 오프라인: 첫째·둘째 주말을 포함하는 범위 (첫 토요일 ~ +8일)
function defaultRange(isOnline: boolean): { from: string; to: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1~12
  if (isOnline) {
    return { from: ymd(year, month, 1), to: ymd(year, month, 10) };
  }
  let firstSat = 1;
  while (new Date(year, month - 1, firstSat).getDay() !== 6) firstSat++;
  return {
    from: ymd(year, month, firstSat),
    to: ymd(year, month, firstSat + 8),
  };
}

// 두 칸을 나란히 놓는다. 폰에서는 칸이 좁아서 위아래로 쌓는다
const PAIR = "grid gap-3 md:grid-cols-2";

const SECTION_LABEL =
  "mb-1.5 font-paper-title text-sm font-semibold text-paper-soft";

// --- MiniMonthPicker: 특정 날짜 탭 선택용 미니 캘린더 ---

function MiniMonthPicker({
  year,
  month, // 1~12
  selected,
  onToggle,
  onPrevMonth,
  onNextMonth,
}: {
  year: number;
  month: number;
  selected: Set<string>;
  onToggle: (dateStr: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}) {
  const firstDow = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (number | null)[] = Array<null>(firstDow).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  const arrow =
    "grid size-9 place-items-center rounded-full text-lg leading-none text-paper-soft transition-colors hover:bg-paper-context hover:text-paper-ink focus-visible:outline-2 focus-visible:outline-paper-ink";

  return (
    <div className="rounded-paper-field bg-paper-context p-3">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={onPrevMonth}
          className={arrow}
          aria-label="이전 달"
        >
          ‹
        </button>
        <span className="font-paper-title text-sm font-bold text-paper-ink">
          {year}년 {month}월
        </span>
        <button
          type="button"
          onClick={onNextMonth}
          className={arrow}
          aria-label="다음 달"
        >
          ›
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7">
        {DAY_NAMES.map((d) => (
          <div
            key={d}
            className="py-1 text-center text-xs font-medium text-paper-faint"
          >
            {d}
          </div>
        ))}
      </div>

      {rows.map((row, ri) => (
        <div key={ri} className="grid grid-cols-7">
          {row.map((day, di) => {
            if (!day) return <div key={di} className="aspect-square" />;
            const dateStr = ymd(year, month, day);
            const isSelected = selected.has(dateStr);
            return (
              <button
                key={di}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onToggle(dateStr)}
                className={`flex aspect-square items-center justify-center rounded-paper-day text-xs tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-paper-ink ${
                  isSelected
                    ? "bg-paper-ink font-semibold text-paper-white"
                    : "font-medium text-paper-ink hover:bg-paper-card"
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// --- 마감일: 생성 폼·수정 창 공용 ---

function VoteDeadlineField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <PaperField
      type="date"
      label="투표 마감"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      hint="이 날까지 투표를 받아요. 마감 전날 디스코드에 남은 인원을 알려요. 비워두면 알리지 않아요."
    />
  );
}

// --- 만들기 창: 1단계 유형 고르기 → 2단계 상세 ---

function PresetSelect({ onSelect }: { onSelect: (type: PollType) => void }) {
  const card =
    "rounded-paper-card border border-paper-line bg-paper-card p-4 text-left transition-colors hover:border-paper-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink";
  return (
    <div>
      <p className="mb-4 text-sm leading-relaxed text-paper-soft">
        모임 유형을 고르세요. 날짜·시간 기본값이 정해지고, 다음 단계에서 고칠 수
        있어요.
      </p>
      <div className="grid gap-3">
        <button
          type="button"
          onClick={() => onSelect("online")}
          className={card}
        >
          <p className="font-paper-title font-bold text-paper-ink">
            온라인 미팅
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-paper-soft">
            매월 1~10일 · 평일 22:00 고정 · 주말 10:00~22:00
          </p>
        </button>
        <button
          type="button"
          onClick={() => onSelect("offline")}
          className={card}
        >
          <p className="font-paper-title font-bold text-paper-ink">
            오프라인 미팅
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-paper-soft">
            첫째·둘째 주말 · 10:00~18:00 · 장소 직접 입력
          </p>
        </button>
      </div>
    </div>
  );
}

function PollForm({
  pollType,
  onBack,
  onSubmit,
  disabled,
}: {
  pollType: PollType;
  onBack: () => void;
  onSubmit: (data: PollFormData) => void;
  disabled?: boolean;
}) {
  const isOnline = pollType === "online";
  const [dateMode, setDateMode] = useState<"range" | "specific">("range");
  const [dateFrom, setDateFrom] = useState(() => defaultRange(isOnline).from);
  const [dateTo, setDateTo] = useState(() => defaultRange(isOnline).to);
  const [specificDates, setSpecificDates] = useState<Set<string>>(new Set());
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth() + 1);
  const [weekdayTime, setWeekdayTime] = useState("22:00");
  const [weekendStart, setWeekendStart] = useState("10:00");
  const [weekendEnd, setWeekendEnd] = useState(isOnline ? "22:00" : "18:00");
  const [location, setLocation] = useState("");
  const [voteDeadline, setVoteDeadline] = useState("");

  const toggleSpecific = (dateStr: string) => {
    setSpecificDates((prev) => {
      const next = new Set(prev);
      if (next.has(dateStr)) {
        next.delete(dateStr);
        return next;
      }
      next.add(dateStr);
      return next;
    });
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth() + 1);
  };

  const sortedSpecific = [...specificDates].sort();
  const spansMonths =
    sortedSpecific[0]?.slice(0, 7) !== sortedSpecific.at(-1)?.slice(0, 7);
  const canSubmit =
    dateMode === "range"
      ? !!dateFrom && !!dateTo && dateFrom <= dateTo
      : sortedSpecific.length > 0;

  const handleSubmit = () => {
    if (!canSubmit) return;
    const isSpecific = dateMode === "specific";
    const firstDate = isSpecific ? sortedSpecific[0] : dateFrom;
    const lastDate = isSpecific ? sortedSpecific.at(-1) : dateTo;
    if (firstDate === undefined || lastDate === undefined) return;
    onSubmit({
      dateFrom: firstDate,
      dateTo: lastDate,
      dates: isSpecific ? sortedSpecific : null,
      timeWeekday: isOnline ? weekdayTime : null,
      timeStart: weekendStart,
      timeEnd: weekendEnd,
      location: location.trim() || null,
      voteDeadline: voteDeadline || null,
    });
  };

  const mode = (value: "range" | "specific", label: string) => (
    <button
      type="button"
      aria-pressed={dateMode === value}
      onClick={() => setDateMode(value)}
      className={`rounded-paper-pill px-3 py-1.5 font-paper-title text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-paper-ink ${
        dateMode === value
          ? "bg-paper-ink text-paper-white"
          : "text-paper-soft hover:text-paper-ink"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="grid gap-5">
      <div className="flex items-center justify-between gap-3">
        <PaperButton variant="line" size="sm" onClick={onBack}>
          ← 유형 다시 고르기
        </PaperButton>
        <span className="rounded-paper-pill bg-paper-context px-3 py-1 font-paper-title text-[13px] font-semibold text-paper-soft">
          {isOnline ? "온라인" : "오프라인"}
        </span>
      </div>

      <div>
        <p className={SECTION_LABEL}>날짜</p>
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-paper-pill bg-paper-context p-1">
          {mode("range", "범위")}
          {mode("specific", "특정 날짜")}
        </div>
        {dateMode === "range" ? (
          <div className={PAIR}>
            <PaperField
              type="date"
              label="시작일"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <PaperField
              type="date"
              label="종료일"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        ) : (
          <div>
            <MiniMonthPicker
              year={viewYear}
              month={viewMonth}
              selected={specificDates}
              onToggle={toggleSpecific}
              onPrevMonth={() => shiftMonth(-1)}
              onNextMonth={() => shiftMonth(1)}
            />
            <p className="mt-2 text-[13px] text-paper-soft">
              {sortedSpecific.length > 0
                ? `${sortedSpecific.map((d) => (spansMonths ? `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}` : Number(d.slice(8)))).join(", ")}일 · ${sortedSpecific.length}일 선택`
                : "가능한 날짜를 눌러서 고르세요."}
            </p>
          </div>
        )}
      </div>

      <div className="grid gap-3">
        {isOnline && (
          <PaperField
            type="time"
            label="평일 시간"
            value={weekdayTime}
            onChange={(e) => setWeekdayTime(e.target.value)}
          />
        )}
        <div className={PAIR}>
          <PaperField
            type="time"
            label="주말 시작"
            value={weekendStart}
            onChange={(e) => setWeekendStart(e.target.value)}
          />
          <PaperField
            type="time"
            label="주말 종료"
            value={weekendEnd}
            onChange={(e) => setWeekendEnd(e.target.value)}
          />
        </div>
      </div>

      {!isOnline && (
        <PaperField
          label="장소"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="예: 강남역 카페, 잠실 공유 오피스"
        />
      )}

      <VoteDeadlineField value={voteDeadline} onChange={setVoteDeadline} />

      <PaperButton onClick={handleSubmit} disabled={disabled || !canSubmit}>
        {disabled
          ? "만드는 중..."
          : !canSubmit
            ? "날짜를 선택하세요"
            : "투표 열기"}
      </PaperButton>
    </div>
  );
}

/**
 * 투표 만들기 창. step이 null이면 닫혀 있다.
 * 1단계(유형)와 2단계(상세)를 한 창 안에서 바꾼다.
 */
export function PollCreateDialog({
  step,
  pollType,
  creating,
  onSelectType,
  onBack,
  onClose,
  onSubmit,
}: {
  step: "preset" | "form" | null;
  pollType: PollType;
  creating: boolean;
  onSelectType: (type: PollType) => void;
  onBack: () => void;
  onClose: () => void;
  onSubmit: (data: PollFormData) => void;
}) {
  return (
    <PaperDialog open={step !== null} onClose={onClose} title="투표 만들기">
      {step === "form" ? (
        <PollForm
          pollType={pollType}
          onBack={onBack}
          onSubmit={onSubmit}
          disabled={creating}
        />
      ) : (
        <PresetSelect onSelect={onSelectType} />
      )}
    </PaperDialog>
  );
}

// --- 수정 창 ---

function EditPollForm({
  poll,
  hasVotes,
  onClose,
  onSaveMeta,
  onSaveSchedule,
}: {
  poll: VotePoll;
  hasVotes: boolean;
  onClose: () => void;
  onSaveMeta: (data: UpdatePollMetaData) => Promise<void>;
  onSaveSchedule: (data: UpdatePollScheduleData) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);

  // 특정 날짜로 만든 일정은 창에서 날짜·시간 수정을 지원하지 않는다 (범위 모드만 인라인 편집)
  const isSpecific = !!poll.dates && poll.dates.length > 0;
  const scheduleEditable = !hasVotes && !isSpecific;

  // 메타 정보
  const [location, setLocation] = useState(poll.location ?? "");
  const [meetingUrl, setMeetingUrl] = useState(poll.meeting_url ?? "");
  const [meetingPassword, setMeetingPassword] = useState(
    poll.meeting_password ?? "",
  );
  // 마감일은 투표가 있어도 바꿀 수 있다 (안내용이라 응답에 영향이 없다)
  const [voteDeadline, setVoteDeadline] = useState(poll.vote_deadline ?? "");

  // 일정 범위 (투표 없을 때만 수정 가능)
  const [dateFrom, setDateFrom] = useState(poll.date_from);
  const [dateTo, setDateTo] = useState(poll.date_to);
  const [timeWeekday, setTimeWeekday] = useState(poll.time_weekday ?? "22:00");
  const [timeStart, setTimeStart] = useState(poll.time_start);
  const [timeEnd, setTimeEnd] = useState(poll.time_end);

  const handleSave = async () => {
    setSaving(true);

    const metaChanged =
      location !== (poll.location ?? "") ||
      meetingUrl !== (poll.meeting_url ?? "") ||
      meetingPassword !== (poll.meeting_password ?? "") ||
      voteDeadline !== (poll.vote_deadline ?? "");

    const scheduleChanged =
      scheduleEditable &&
      (dateFrom !== poll.date_from ||
        dateTo !== poll.date_to ||
        timeWeekday !== (poll.time_weekday ?? "22:00") ||
        timeStart !== poll.time_start ||
        timeEnd !== poll.time_end);

    if (metaChanged) {
      await onSaveMeta({
        location: location.trim() || null,
        meeting_url: meetingUrl.trim() || null,
        meeting_password: meetingPassword.trim() || null,
        vote_deadline: voteDeadline || null,
      });
    }
    if (scheduleChanged) {
      await onSaveSchedule({
        date_from: dateFrom,
        date_to: dateTo,
        dates: null,
        time_weekday: poll.type === "online" ? timeWeekday : null,
        time_start: timeStart,
        time_end: timeEnd,
      });
    }
    if (!metaChanged && !scheduleChanged) {
      onClose();
    }

    setSaving(false);
  };

  const note =
    "rounded-paper-field bg-paper-context px-3.5 py-2.5 text-[13px] leading-relaxed text-paper-soft";

  return (
    <div className="grid gap-4">
      {/* 날짜 범위·시간 — 투표 없고 범위 모드일 때만 */}
      {scheduleEditable && (
        <>
          <div className={PAIR}>
            <PaperField
              type="date"
              label="시작일"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <PaperField
              type="date"
              label="종료일"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
          {poll.type === "online" ? (
            <PaperField
              type="time"
              label="평일 시간"
              value={timeWeekday}
              onChange={(e) => setTimeWeekday(e.target.value)}
            />
          ) : (
            <div className={PAIR}>
              <PaperField
                type="time"
                label="시작 시간"
                value={timeStart}
                onChange={(e) => setTimeStart(e.target.value)}
              />
              <PaperField
                type="time"
                label="종료 시간"
                value={timeEnd}
                onChange={(e) => setTimeEnd(e.target.value)}
              />
            </div>
          )}
        </>
      )}

      {hasVotes && (
        <p className={note}>
          이미 투표한 멤버가 있어 날짜·시간은 수정할 수 없어요.
        </p>
      )}
      {!hasVotes && isSpecific && (
        <p className={note}>
          특정 날짜로 만든 일정이에요. 날짜·시간을 바꾸려면 일정을 다시
          만들어주세요.
        </p>
      )}

      {/* 메타 정보 */}
      {poll.status === "open" && (
        <VoteDeadlineField value={voteDeadline} onChange={setVoteDeadline} />
      )}
      {poll.type === "offline" && (
        <PaperField
          label="장소"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="예: 강남역 스타벅스"
        />
      )}
      {poll.type === "online" && (
        <>
          <PaperField
            type="url"
            label="회의 링크"
            value={meetingUrl}
            onChange={(e) => setMeetingUrl(e.target.value)}
            placeholder="https://..."
          />
          <PaperField
            label="비밀번호"
            value={meetingPassword}
            onChange={(e) => setMeetingPassword(e.target.value)}
            placeholder="없으면 비워두세요"
          />
        </>
      )}

      <PaperButton onClick={() => void handleSave()} disabled={saving}>
        {saving ? "저장 중..." : "저장"}
      </PaperButton>
    </div>
  );
}

/** 일정 수정 창. 닫혀 있는 동안에도 달려 있고, 열릴 때마다 일정의 현재 값에서 시작한다 */
export function EditPollDialog({
  open,
  ...form
}: {
  open: boolean;
  poll: VotePoll;
  hasVotes: boolean;
  onClose: () => void;
  onSaveMeta: (data: UpdatePollMetaData) => Promise<void>;
  onSaveSchedule: (data: UpdatePollScheduleData) => Promise<void>;
}) {
  return (
    <PaperDialog open={open} onClose={form.onClose} title="일정 수정">
      <EditPollForm {...form} />
    </PaperDialog>
  );
}
