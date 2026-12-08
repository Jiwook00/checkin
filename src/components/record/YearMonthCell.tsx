import { useState } from "react";
import { getArticleAvatar } from "../../lib/avatar";
import {
  getAnnualReviewYear,
  getRecordCalendar,
  getRecordDayCountdown,
  getRecordDayMark,
  getRecordReviewPeriod,
  getRecordToday,
  type RecordDayMark,
  type RecordYearMonth,
  type RecordYearMonthStatus,
} from "../../lib/record";
import type { Retrospective } from "../../types";
import type { CssVars } from "./cssVars";
import YearBubble from "./YearBubble";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const MARK_STYLE: Record<RecordDayMark, string> = {
  confirmed: "bg-(--mc) text-(--on)",
  estimated: "text-(--mc) shadow-[inset_0_0_0_1.5px_var(--mc)]",
  upcoming:
    "text-(--mc) outline-[1.5px] -outline-offset-[1.5px] outline-(--mc) outline-dashed",
};

interface YearMonthCellProps {
  item: RecordYearMonth<Retrospective>;
  now: Date;
  // 사람별 보기에서 고른 사람. 없으면 전체
  who: string | null;
  finePointer: boolean;
  popoverOpen: boolean;
  onSelect: (month: string) => void;
}

function describeStatus(
  status: RecordYearMonthStatus,
  reviewPeriod: string,
  countdown: number | null,
): string {
  if (status === "before-records") return "기록 전";
  if (status === "later") return "아직";
  if (status === "past-empty") return "글 없음";
  if (status === "upcoming" && countdown !== null)
    return `${reviewPeriod} 회고 · ${countdown === 0 ? "D-DAY" : `D-${countdown}`}`;
  return `${reviewPeriod} 회고`;
}

// 달 하나: 그달 색 숫자 · 미니 달력 · 감정 점 줄. 마우스는 올리면 얼굴 말풍선, 터치는 눌러서 글 목록 말풍선.
export default function YearMonthCell({
  item,
  now,
  who,
  finePointer,
  popoverOpen,
  onSelect,
}: YearMonthCellProps) {
  const { month, meeting, status, articles } = item;
  const [hovered, setHovered] = useState(false);
  const monthNumber = Number(month.slice(5));
  const reviewPeriod = getRecordReviewPeriod(month);
  const navigable = status !== "before-records" && status !== "later";
  const empty = !navigable || status === "past-empty";
  const mark = getRecordDayMark(meeting, status);
  const muted =
    who !== null &&
    navigable &&
    !articles.some((article) => article.member_id === who);
  const today = getRecordToday(now);
  const countdown =
    status === "upcoming" ? getRecordDayCountdown(meeting, now) : null;
  const meetingDate = meeting.date;
  const weekday = meetingDate
    ? WEEKDAYS[new Date(`${meetingDate}T00:00:00Z`).getUTCDay()]
    : "";
  const bubbleLabel = `${articles.length}명 · ${monthNumber}.${meetingDate?.slice(8)} ${weekday}${meeting.source === "estimated" ? " 무렵" : ""}`;
  const cells = getRecordCalendar(month, meeting.date);

  return (
    <div
      data-testid="year-month"
      data-month={month}
      data-status={status}
      data-muted={muted}
      data-open={popoverOpen}
      style={
        {
          "--mc": `var(--color-month-${monthNumber})`,
          "--on": `var(--color-month-${monthNumber}-ink)`,
        } as CssVars
      }
      className={`relative flex min-h-0 flex-col rounded-paper-card transition-[transform,box-shadow,opacity] duration-150 motion-reduce:transition-none ${
        empty
          ? "bg-transparent shadow-[inset_0_0_0_1.5px_var(--color-paper-line)]"
          : "bg-paper-card shadow-[0_1px_0_#0000000f]"
      } ${muted ? "opacity-30" : ""} ${
        popoverOpen ? "shadow-[0_0_0_2.5px_var(--mc)]" : ""
      } ${hovered && finePointer ? "z-10 -translate-y-0.5 shadow-[0_12px_24px_-16px_#00000077] motion-reduce:translate-y-0" : ""}`}
    >
      {navigable && (
        <button
          type="button"
          data-year-cover={month}
          aria-label={`${month.slice(0, 4)}년 ${monthNumber}월 모임 (${reviewPeriod} 회고 ${articles.length}편) ${finePointer ? "달 화면으로" : "글 목록 열기"}`}
          aria-haspopup={finePointer ? undefined : "dialog"}
          aria-expanded={finePointer ? undefined : popoverOpen}
          onClick={() => onSelect(month)}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setHovered(true)}
          onBlur={() => setHovered(false)}
          className="absolute inset-0 z-[1] cursor-pointer rounded-[inherit] focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
        />
      )}
      <p className="flex items-baseline gap-2 px-3 pt-3">
        <span
          className={`font-paper-title text-[28px] leading-none text-(--mc) ${empty ? "opacity-40" : ""}`}
        >
          {monthNumber}
        </span>
        <span className="font-paper-title text-[13px] text-paper-soft">
          {describeStatus(status, reviewPeriod, countdown)}
        </span>
      </p>
      <div
        aria-hidden="true"
        className={`grid grid-cols-7 px-2 pt-2 pb-2.5 text-center font-paper-title text-[11px] leading-[18px] text-paper-soft ${
          empty && !mark ? "opacity-45" : ""
        }`}
      >
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="text-[10px] text-paper-faint">
            {weekday}
          </span>
        ))}
        {cells.map(({ date, day, inMonth, isMeeting }) => {
          if (!inMonth) return <span key={date} />;
          return (
            <span key={date} className="relative h-[21px]">
              <b
                data-meeting-day={isMeeting && mark ? "" : undefined}
                className={`inline-block min-w-[18px] rounded-md font-normal ${
                  isMeeting && mark ? MARK_STYLE[mark] : ""
                } ${date === today ? "text-paper-ink underline decoration-[1.5px] underline-offset-2" : ""}`}
              >
                {day}
              </b>
              {isMeeting &&
                mark &&
                hovered &&
                finePointer &&
                articles.length > 0 && (
                  <YearBubble articles={articles} label={bubbleLabel} />
                )}
            </span>
          );
        })}
      </div>
      <p className="mt-auto flex flex-wrap items-center gap-1 px-3 pb-3">
        {articles.map((article) => (
          <i
            key={article.id}
            data-dot-dim={who !== null && article.member_id !== who}
            style={
              {
                "--fc": `var(--color-emo-${getArticleAvatar(article.avatar).color})`,
              } as CssVars
            }
            className={`size-[9px] rounded-full bg-(--fc) ${
              who !== null && article.member_id !== who ? "opacity-20" : ""
            }`}
          />
        ))}
        {navigable && (articles.length > 0 || status === "upcoming") && (
          <em className="ml-1 font-paper-title text-xs text-paper-soft not-italic">
            {articles.length}편
          </em>
        )}
        {navigable && getAnnualReviewYear(month) !== null && (
          <span className="ml-auto text-[10px] text-paper-soft">1년 회고</span>
        )}
      </p>
    </div>
  );
}
