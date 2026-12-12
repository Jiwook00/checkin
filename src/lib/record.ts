import type { Retrospective, VotePoll } from "../types";
import { clockTime, parseCalendarDate } from "./calendar-date";
import { IS_DEMO } from "./demo/mode";

type RecordArticle = Pick<
  Retrospective,
  "id" | "session" | "created_at" | "presentation_order"
>;
type RecordPoll = Pick<
  VotePoll,
  "year" | "month" | "status" | "confirmed_date"
>;
type MeetingSource = "poll" | "known" | "estimated";

export interface RecordMeeting {
  month: string;
  date: string | null;
  source: MeetingSource | null;
}

export type RecordMonthStatus =
  | "before-records"
  | "past-empty"
  | "past-confirmed"
  | "past-estimated"
  | "upcoming";

export const FIRST_MEETING_MONTH = IS_DEMO ? "2026-02" : "2023-02";

// #175에서 확인된 날짜. 표에서 추정으로 표시한 달은 둘째 토요일 규칙으로 계산한다.
const KNOWN_MEETING_DAYS: Readonly<Partial<Record<string, number>>> = {
  "2023-04": 14,
  "2023-05": 9,
  "2023-06": 1,
  "2023-07": 3,
  "2023-08": 4,
  "2023-09": 4,
  "2023-10": 10,
  "2023-12": 4,
  "2024-01": 3,
  "2024-03": 15,
  "2024-04": 3,
  "2024-06": 2,
  "2024-10": 8,
  "2024-11": 7,
  "2024-12": 5,
  "2025-01": 10,
  "2025-02": 4,
  "2025-03": 6,
  "2025-04": 8,
  "2025-05": 8,
  "2025-06": 10,
  "2025-07": 5,
  "2025-08": 2,
  "2025-09": 2,
  "2025-10": 2,
  "2025-11": 3,
  "2025-12": 13,
  "2026-01": 10,
  "2026-02": 8,
};

// owner 결정(2026-12-08): 투표에 11월 28일도 있지만 기록에는 14일을 쓴다.
const FIXED_MEETING_DATES: Readonly<Partial<Record<string, string>>> = {
  "2026-11": "2026-11-14",
};

// #191: 돌아보는 해와 실제 연간 회고 모임 달. 날짜는 모임 날짜 규칙을 따른다.
const ANNUAL_REVIEW_MONTHS: Readonly<Record<number, string>> = {
  2023: "2024-01",
  2025: "2025-12",
  2026: "2027-01",
};

export function getAnnualReviewYear(month: string): number | null {
  const review = Object.entries(ANNUAL_REVIEW_MONTHS).find(
    ([, meetingMonth]) => meetingMonth === month,
  );
  return review ? Number(review[0]) : null;
}

export function getRecordReviewPeriod(month: string): string {
  const annualYear = getAnnualReviewYear(month);
  if (annualYear !== null) return `${annualYear}년`;
  const meetingMonth = Number(month.slice(5));
  return `${meetingMonth === 1 ? 12 : meetingMonth - 1}월`;
}

const seoulDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function calendarDate(month: string, day: number): string {
  return `${month}-${String(day).padStart(2, "0")}`;
}

function daysBetween(from: string, to: string): number {
  const midnight = (date: string) => Date.parse(`${date}T00:00:00Z`);
  return (midnight(to) - midnight(from)) / 86_400_000;
}

export function getMeetingMonth(session: string): string | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(session)) return null;
  const year = Number(session.slice(0, 4));
  const month = Number(session.slice(5));
  const meetingYear = String(year + (month === 12 ? 1 : 0)).padStart(4, "0");
  const meetingMonth = String((month % 12) + 1).padStart(2, "0");
  return `${meetingYear}-${meetingMonth}`;
}

export function groupRecordArticles<T extends RecordArticle>(
  articles: readonly T[],
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const article of articles) {
    const month = getMeetingMonth(article.session);
    if (!month) continue;
    const group = groups.get(month);
    if (group) group.push(article);
    else groups.set(month, [article]);
  }

  for (const group of groups.values()) {
    group.sort((a, b) => {
      if (a.presentation_order !== null && b.presentation_order !== null)
        return b.presentation_order - a.presentation_order;
      if (a.presentation_order !== null) return -1;
      if (b.presentation_order !== null) return 1;
      return Date.parse(a.created_at) - Date.parse(b.created_at);
    });
  }
  return groups;
}

export function getRecordMeeting(
  month: string,
  polls: readonly RecordPoll[],
): RecordMeeting {
  if (month < FIRST_MEETING_MONTH) {
    return { month, date: null, source: null };
  }

  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5));
  const fixedDate = FIXED_MEETING_DATES[month];
  let pollDate: string | null = null;
  for (const poll of polls) {
    const date = poll.confirmed_date;
    if (
      poll.year === year &&
      poll.month === monthNumber &&
      poll.status === "confirmed" &&
      date &&
      parseCalendarDate(date) &&
      (!fixedDate || date === fixedDate) &&
      (!pollDate || date < pollDate)
    ) {
      pollDate = date;
    }
  }
  if (pollDate) return { month, date: pollDate, source: "poll" };
  if (fixedDate) return { month, date: fixedDate, source: "known" };

  const knownDay = KNOWN_MEETING_DAYS[month];
  if (knownDay) {
    return { month, date: calendarDate(month, knownDay), source: "known" };
  }

  const firstWeekday = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  const day = 8 + ((6 - firstWeekday + 7) % 7);
  return { month, date: calendarDate(month, day), source: "estimated" };
}

export function getRecordMonthStatus(
  meeting: RecordMeeting,
  articleCount: number,
  now: Date,
): RecordMonthStatus {
  if (!meeting.date) return "before-records";
  if (meeting.date >= seoulDate.format(now)) return "upcoming";
  if (articleCount === 0) return "past-empty";
  return meeting.source === "estimated" ? "past-estimated" : "past-confirmed";
}

export function getRecordDayCountdown(
  meeting: RecordMeeting,
  now: Date,
): number | null {
  const today = seoulDate.format(now);
  return meeting.date && meeting.date >= today
    ? daysBetween(today, meeting.date)
    : null;
}

export function getRecordNeighbors<T extends Pick<Retrospective, "id">>(
  cards: readonly T[],
  articleId: string,
): { previous: T | null; next: T | null } {
  const index = cards.findIndex(({ id }) => id === articleId);
  if (index < 0) return { previous: null, next: null };
  return { previous: cards[index - 1] ?? null, next: cards[index + 1] ?? null };
}

const PREVIEW_LENGTH = 140;
const DB_PREVIEW_LENGTH = 300;
const INLINE_NODES = new Set(["text", "hardBreak"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function nodeType(node: unknown): unknown {
  return isRecord(node) ? node.type : undefined;
}

function tiptapText(node: unknown): string {
  if (!isRecord(node)) return "";
  if (node.type === "hardBreak") return " ";
  if (typeof node.text === "string") return node.text;
  const { content } = node;
  if (!Array.isArray(content)) return "";
  const inline = content.every((child) =>
    INLINE_NODES.has(String(nodeType(child))),
  );
  return content.map(tiptapText).join(inline ? "" : " ");
}

function plainText(content: string): string {
  if (content.trimStart().startsWith("{")) {
    try {
      const doc: unknown = JSON.parse(content);
      if (nodeType(doc) === "doc") return tiptapText(doc);
    } catch {
      // 중괄호로 시작하는 평범한 글이다.
    }
  }
  return content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^\s{0,3}(#{1,6}|[-*+>]|\d+\.)\s+/gm, "")
    .replace(/[*_`~]/g, "");
}

// 목록 미리보기 칸(checkin_retrospectives.preview, #277)과 같은 글자: 서식과 JSON을 걷어내고
// 공백을 모은 뒤 300자(이모지도 한 글자)까지 둔다. DB가 만드는 값과 같다.
// 원문 다시 가져오기처럼 목록을 다시 받지 않고 본문만 바뀐 글의 칸을 앱에서 맞출 때 쓴다.
export function makeRecordPreview(content: string): string {
  const text = plainText(content).replace(/\s+/g, " ").trim();
  return Array.from(text).slice(0, DB_PREVIEW_LENGTH).join("");
}

// 카드 미리보기: 미리보기 칸을 두 줄에 들어갈 만큼 자른다.
export function cutRecordPreview(preview: string | null): string {
  if (!preview) return "";
  return preview.length > PREVIEW_LENGTH
    ? preview.slice(0, PREVIEW_LENGTH) + "…"
    : preview;
}

// 본문에서 바로 만든 카드 미리보기
export function getRecordPreview(content: string): string {
  return cutRecordPreview(makeRecordPreview(content));
}

export function getRecordToday(now: Date): string {
  return seoulDate.format(now);
}

export function getRecordCurrentMonth(now: Date): string {
  return getRecordToday(now).slice(0, 7);
}

function isConfirmedMeeting(meeting: RecordMeeting): boolean {
  return meeting.date !== null && meeting.source !== "estimated";
}

// #190: 처음 열리는 달. 오늘 이후의 확정 모임이 있는 달(이번 달·다음 달)이 먼저이고,
// 없으면 확정된 지난 모임 중 가장 최근 달을 계속 보여 준다. 추정 날짜만 있는 달은 열지 않는다.
export function getRecordOpenMonth(
  now: Date,
  polls: readonly RecordPoll[],
): string {
  const today = getRecordToday(now);
  const current = getRecordCurrentMonth(now);
  for (const month of [current, shiftRecordMonth(current, 1)]) {
    const meeting = getRecordMeeting(month, polls);
    if (isConfirmedMeeting(meeting) && meeting.date! >= today) return month;
  }
  for (let month = current; month >= FIRST_MEETING_MONTH; ) {
    const meeting = getRecordMeeting(month, polls);
    if (isConfirmedMeeting(meeting) && meeting.date! < today) return month;
    month = shiftRecordMonth(month, -1);
  }
  return current;
}

// 글을 미리 올리는 다음 모임 달. 열린 달의 모임이 남아 있으면 그 달, 지났으면 그다음 달이다.
export function getRecordNextMonth(
  now: Date,
  polls: readonly RecordPoll[],
): string {
  const open = getRecordOpenMonth(now, polls);
  const { date } = getRecordMeeting(open, polls);
  return date !== null && date >= getRecordToday(now)
    ? open
    : shiftRecordMonth(open, 1);
}

export type RecordPendingPoll = Pick<VotePoll, "year" | "month" | "status">;

export interface RecordSchedule {
  // 다음 모임 달인데 날짜가 아직 확정되지 않았다
  deciding: boolean;
  // 정하는 중일 때만: 열린·마감 투표가 있으면 "open", 없으면 "none"
  vote: "open" | "none" | null;
  canAdd: boolean;
  countdown: number | null;
}

export function getRecordSchedule(
  month: string,
  now: Date,
  polls: readonly RecordPoll[],
  pendingPolls: readonly RecordPendingPoll[],
): RecordSchedule {
  const meeting = getRecordMeeting(month, polls);
  const isNext = month === getRecordNextMonth(now, polls);
  const deciding = isNext && !isConfirmedMeeting(meeting);
  const upcoming = meeting.date !== null && meeting.date >= getRecordToday(now);
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5));
  const voting = pendingPolls.some(
    (poll) =>
      poll.year === year &&
      poll.month === monthNumber &&
      poll.status !== "confirmed",
  );
  return {
    deciding,
    vote: deciding ? (voting ? "open" : "none") : null,
    canAdd: isNext || upcoming,
    countdown:
      upcoming && !deciding ? getRecordDayCountdown(meeting, now) : null,
  };
}

export function shiftRecordMonth(month: string, delta: number): string {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1;
  const next = index + delta;
  const year = String(Math.floor(next / 12)).padStart(4, "0");
  return `${year}-${String((next % 12) + 1).padStart(2, "0")}`;
}

export interface RecordCalendarCell {
  date: string;
  day: number;
  inMonth: boolean;
  isMeeting: boolean;
}

// 일요일부터 시작하는 온전한 주로 채운 달력. 모임 날 하나를 표시한다.
export function getRecordCalendar(
  month: string,
  meetingDate: string | null,
): RecordCalendarCell[] {
  const first = Date.parse(`${month}-01T00:00:00Z`);
  const lead = new Date(first).getUTCDay();
  const daysInMonth = new Date(
    Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0),
  ).getUTCDate();
  const total = Math.ceil((lead + daysInMonth) / 7) * 7;
  return Array.from({ length: total }, (_, index) => {
    const at = new Date(first + (index - lead) * 86_400_000);
    const date = at.toISOString().slice(0, 10);
    return {
      date,
      day: at.getUTCDate(),
      inMonth: date.startsWith(month),
      isMeeting: date === meetingDate,
    };
  });
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

// "11월 7일 (토) 오전 11시". 시각이 없으면 날짜만 쓴다.
export function formatRecordMeetingDate(
  date: string,
  time: string | null,
): string {
  const day = parseCalendarDate(date);
  if (!day) return "날짜 미정";
  const label = `${day.getUTCMonth() + 1}월 ${day.getUTCDate()}일 (${WEEKDAYS[day.getUTCDay()]})`;
  const clockLabel = clockTime(time);
  if (!clockLabel) return label;
  const hour = Number(clockLabel.slice(0, 2));
  const minute = Number(clockLabel.slice(3, 5));
  const half = hour < 12 ? "오전" : "오후";
  const clock = `${half} ${hour > 12 ? hour - 12 : hour || 12}시`;
  return minute ? `${label} ${clock} ${minute}분` : `${label} ${clock}`;
}

export type RecordYearMonthStatus = RecordMonthStatus | "later";

export interface RecordYearMonth<T> {
  month: string;
  meeting: RecordMeeting;
  status: RecordYearMonthStatus;
  articles: T[];
}

// 연도 탭: 열린 달이 다음 해이면 그 해까지, 가까운 해가 먼저다.
export function getRecordYears(
  now: Date,
  openMonth = getRecordCurrentMonth(now),
): number[] {
  const first = Number(FIRST_MEETING_MONTH.slice(0, 4));
  const last = Math.max(
    Number(getRecordCurrentMonth(now).slice(0, 4)),
    Number(openMonth.slice(0, 4)),
  );
  return Array.from({ length: last - first + 1 }, (_, i) => last - i);
}

// 연도 보기의 열두 달. 달 화면으로 갈 수 있는 마지막 달(다음 모임 달)보다 뒤는 "later"다.
export function getRecordYear<T extends RecordArticle>(
  year: number,
  articles: readonly T[],
  polls: readonly RecordPoll[],
  now: Date,
): RecordYearMonth<T>[] {
  const groups = groupRecordArticles(articles);
  const lastMonth = shiftRecordMonth(getRecordCurrentMonth(now), 1);
  return Array.from({ length: 12 }, (_, index) => {
    const month = `${String(year).padStart(4, "0")}-${String(index + 1).padStart(2, "0")}`;
    if (month > lastMonth) {
      return {
        month,
        meeting: { month, date: null, source: null },
        status: "later" as const,
        articles: [],
      };
    }
    const meeting = getRecordMeeting(month, polls);
    const cards = groups.get(month) ?? [];
    return {
      month,
      meeting,
      status: getRecordMonthStatus(meeting, cards.length, now),
      articles: cards,
    };
  });
}

export type RecordDayMark = "confirmed" | "estimated" | "upcoming";

// 달력 속 모임 날의 모양: 확정은 채움, 추정은 빈 동그라미, 다가오는 모임은 점선
export function getRecordDayMark(
  meeting: RecordMeeting,
  status: RecordYearMonthStatus,
): RecordDayMark | null {
  if (!meeting.date || status === "later") return null;
  if (status === "upcoming") return "upcoming";
  return meeting.source === "estimated" ? "estimated" : "confirmed";
}
