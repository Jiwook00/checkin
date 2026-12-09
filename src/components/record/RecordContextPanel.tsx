import {
  FIRST_MEETING_MONTH,
  formatRecordMeetingDate,
  getRecordCalendar,
  type RecordMeeting,
  type RecordMonthStatus,
} from "../../lib/record";
import type { ConfirmedPoll } from "../../lib/vote";
import type { Announcement } from "../../types";
import MiniCalendar from "./MiniCalendar";
import QuestionBubble from "./QuestionBubble";

interface RecordContextPanelProps {
  month: string;
  currentMonth: string;
  today: string;
  lastMonth: string;
  meeting: RecordMeeting;
  status: RecordMonthStatus;
  countdown: number | null;
  // 다음 모임 달인데 날짜가 아직 확정되지 않았다 (#190)
  deciding: boolean;
  poll: ConfirmedPoll | null;
  question: string | undefined;
  announcement: Announcement | null;
  onMonthChange: (delta: number) => void;
  onCurrentMonth: () => void;
  onYearOpen: () => void;
  onMeetingHover: (hovering: boolean) => void;
}

function describeMeeting(
  meeting: RecordMeeting,
  status: RecordMonthStatus,
  poll: ConfirmedPoll | null,
  deciding: boolean,
): { title: string; detail: string[] } {
  const date = meeting.date;
  if (!date) return { title: "기록이 시작되기 전이에요", detail: [] };
  if (meeting.source === "estimated") {
    return {
      title: `${formatRecordMeetingDate(date, null)} 무렵`,
      detail: [
        status === "upcoming" || deciding
          ? "아직 날짜를 정하는 중이에요"
          : "예전 모임이라 날짜는 추정이에요",
      ],
    };
  }
  const place = poll?.location ?? (poll?.type === "online" ? "온라인" : null);
  return {
    title: formatRecordMeetingDate(
      date,
      meeting.source === "poll" ? (poll?.confirmed_time ?? null) : null,
    ),
    detail: place ? [place] : [],
  };
}

// 기록 탭의 맥락 칸: 달력 · 모임 정보 · 공통 질문 · 공지.
export default function RecordContextPanel({
  month,
  currentMonth,
  today,
  lastMonth,
  meeting,
  status,
  countdown,
  deciding,
  poll,
  question,
  announcement,
  onMonthChange,
  onCurrentMonth,
  onYearOpen,
  onMeetingHover,
}: RecordContextPanelProps) {
  const { title, detail } = describeMeeting(meeting, status, poll, deciding);
  if (status === "upcoming" && countdown !== null)
    detail.push(countdown === 0 ? "D-DAY" : `D-${countdown}`);

  return (
    <aside className="flex flex-col gap-[22px] border-b border-paper-line bg-paper-context px-3 pt-4 pb-[22px] text-sm [grid-area:left] md:sticky md:top-0 md:h-screen md:overflow-y-auto md:border-r md:border-b-0">
      <div className="rounded-paper-card bg-paper-card p-3.5 pb-4 shadow-[0_1px_0_#0000000f]">
        <MiniCalendar
          month={month}
          currentMonth={currentMonth}
          cells={getRecordCalendar(month, meeting.date)}
          today={today}
          meetingFilled={
            status !== "upcoming" && meeting.source !== "estimated"
          }
          canGoPrevious={month > FIRST_MEETING_MONTH}
          canGoNext={month < lastMonth}
          onMonthChange={onMonthChange}
          onCurrentMonth={onCurrentMonth}
          onYearOpen={onYearOpen}
          onMeetingHover={onMeetingHover}
        />
        <div className="mt-2.5 grid grid-cols-[10px_minmax(0,1fr)] items-start gap-2.5">
          <i className="mt-1.5 size-2.5 rounded-[3px] bg-(--mc)" />
          <p>
            <b className="font-paper-title text-[15px] font-semibold">
              {title}
            </b>
            {detail.length > 0 && (
              <span className="block text-paper-soft">
                {detail.join(" · ")}
              </span>
            )}
          </p>
        </div>
      </div>
      {question && <QuestionBubble question={question} />}
      {announcement && (
        <section
          aria-label="공지"
          className="rounded-paper-card border border-paper-line bg-paper-card px-4 py-3.5"
        >
          <h2 className="mb-1.5 font-paper-title text-[15px] font-bold">
            공지
          </h2>
          <p className="whitespace-pre-wrap wrap-anywhere text-[15px] leading-relaxed">
            {announcement.content}
          </p>
          {announcement.checkin_members && (
            <p className="mt-2 wrap-anywhere text-xs text-paper-soft">
              {announcement.checkin_members.nickname}
            </p>
          )}
        </section>
      )}
    </aside>
  );
}
