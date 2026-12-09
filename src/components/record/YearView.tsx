import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  getRecordCurrentMonth,
  getRecordYear,
  type RecordYearMonth,
} from "../../lib/record";
import { recordPath, recordYearPath } from "../../lib/record-route";
import type { ConfirmedPoll } from "../../lib/vote";
import { useFinePointer } from "../../hooks/useFinePointer";
import type { Retrospective } from "../../types";
import YearMonthCell from "./YearMonthCell";
import YearPopover from "./YearPopover";

interface YearViewProps {
  year: number;
  years: number[];
  now: Date;
  articles: Retrospective[];
  polls: ConfirmedPoll[];
  // 연도 보기로 오기 전에 보던 모임 달. 돌아가기 버튼이 이 달로 간다
  backMonth: string;
}

const pill =
  "inline-flex min-h-9 items-center rounded-paper-pill px-2.5 pt-[5px] pb-[3px] font-paper-title text-base font-semibold sm:px-3.5 sm:text-lg";

// /:year — 열두 달을 한눈에 보고 다른 달로 찾아간다. 맥락 칸은 없다.
export default function YearView({
  year,
  years,
  now,
  articles,
  polls,
  backMonth,
}: YearViewProps) {
  const navigate = useNavigate();
  const finePointer = useFinePointer();
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [openMonth, setOpenMonth] = useState<string | null>(null);

  const months = useMemo(
    () => getRecordYear(year, articles, polls, now),
    [year, articles, polls, now],
  );
  const authors = useMemo(() => {
    const byId = new Map<string, string>();
    for (const article of articles)
      byId.set(article.member_id, article.checkin_members?.nickname ?? "");
    return [...byId]
      .filter(([, name]) => name)
      .sort((a, b) => a[1].localeCompare(b[1], "ko"));
  }, [articles]);

  const meetings = months.filter(({ status }) =>
    status.startsWith("past-"),
  ).length;
  const posts = months.reduce(
    (sum, { articles: list }) => sum + list.length,
    0,
  );
  const currentYear = Number(getRecordCurrentMonth(now).slice(0, 4));
  const opened: RecordYearMonth<Retrospective> | undefined = months.find(
    ({ month }) => month === openMonth,
  );

  const select = (month: string) => {
    if (finePointer) void navigate(recordPath(month));
    else setOpenMonth((value) => (value === month ? null : month));
  };

  return (
    <div className="relative" ref={setContainer}>
      <h1 className="sr-only">{year}년 기록</h1>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Link
          to={recordPath(backMonth)}
          className="inline-flex min-h-9 items-center rounded-paper-pill border border-paper-line bg-paper-white px-3 text-sm font-semibold whitespace-nowrap hover:border-paper-soft"
        >
          ← {Number(backMonth.slice(5))}월로
        </Link>
        <nav
          aria-label="연도"
          className="inline-flex flex-wrap gap-0.5 rounded-paper-pill bg-paper-context p-1"
        >
          {years.map((value) => (
            <Link
              key={value}
              to={recordYearPath(value)}
              aria-current={value === year ? "page" : undefined}
              onClick={() => setOpenMonth(null)}
              className={`${pill} ${
                value === year
                  ? "bg-paper-ink text-paper-white"
                  : "text-paper-soft hover:text-paper-ink"
              }`}
            >
              {value}
            </Link>
          ))}
        </nav>
        <p className="flex items-center gap-2.5 text-sm text-paper-soft md:ml-auto">
          <span>
            모임 {meetings}번 · 글 {posts}편
          </span>
          {year < currentYear && (
            <span aria-disabled="true" className="font-paper-title opacity-50">
              {year} 결산 · 준비 중
            </span>
          )}
        </p>
      </div>
      <div
        role="group"
        aria-label="사람별로 보기"
        className="my-3.5 mb-5 flex flex-wrap items-center gap-1.5 text-[13px] text-paper-soft"
      >
        <span className="mr-1">사람별</span>
        {[["", "전체"] as const, ...authors].map(([id, name]) => {
          const pressed = (who ?? "") === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={pressed}
              onClick={() => setWho(id || null)}
              className={`min-h-8 rounded-paper-pill border px-3 text-[13px] font-medium ${
                pressed
                  ? "border-paper-ink bg-paper-ink text-paper-white"
                  : "border-paper-line bg-paper-white hover:border-paper-soft"
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-x-2.5 gap-y-3 min-[760px]:grid-cols-3 min-[760px]:gap-x-3.5 min-[760px]:gap-y-[18px] min-[1000px]:grid-cols-4">
        {months.map((item) => (
          <YearMonthCell
            key={item.month}
            item={item}
            now={now}
            who={who}
            finePointer={finePointer}
            popoverOpen={!finePointer && openMonth === item.month}
            onSelect={select}
          />
        ))}
      </div>
      {!finePointer && opened && (
        <YearPopover
          item={opened}
          container={container}
          onClose={() => setOpenMonth(null)}
          onOpenArticle={(id) => void navigate(recordPath(opened.month, id))}
          onOpenMonth={() => void navigate(recordPath(opened.month))}
        />
      )}
    </div>
  );
}
