import { useEffect, useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  getMeetingMonth,
  getRecordCurrentMonth,
  getRecordDayCountdown,
  getRecordMeeting,
  getRecordMonthStatus,
  getRecordToday,
  getRecordYears,
  type RecordMonthStatus,
  groupRecordArticles,
  shiftRecordMonth,
} from "../../lib/record";
import {
  recordPath,
  recordYearPath,
  type parseRecordPath,
} from "../../lib/record-route";
import { getConfirmedPolls, type ConfirmedPoll } from "../../lib/vote";
import type { Member } from "../../hooks/useAuth";
import type {
  Retrospective,
  RetrospectiveEngagement,
  SessionQuestions,
} from "../../types";
import type { CssVars } from "./cssVars";
import IconRail from "./IconRail";
import MobileTopBar from "./MobileTopBar";
import MonthBanner from "./MonthBanner";
import RecordCardGrid from "./RecordCardGrid";
import RecordContextPanel from "./RecordContextPanel";
import RecordReader from "./RecordReader";
import YearView from "./YearView";

interface RecordPageProps {
  route: ReturnType<typeof parseRecordPath>;
  member: Pick<Member, "id" | "nickname" | "avatar_url" | "is_admin">;
  articles: Retrospective[];
  loading: boolean;
  sessionQuestions: SessionQuestions;
  engagement: Record<string, RetrospectiveEngagement>;
  onAddClick: () => void;
  addModalOpen: boolean;
}

// 연도 보기로 올 때 달력이 실어 보낸 "보던 모임 달"
function getFromMonth(state: unknown): string | null {
  if (typeof state !== "object" || state === null || !("from" in state))
    return null;
  const { from } = state;
  return typeof from === "string" && /^\d{4}-\d{2}$/.test(from) ? from : null;
}

function getEmptyMessage(status: RecordMonthStatus): string | undefined {
  if (status === "before-records") return "기록이 시작되기 전이에요.";
  if (status === "past-empty") return "이 달에는 올라온 글이 없어요.";
  return undefined;
}

// /dev/record — 이번 모임 달 화면. 달력의 이전·다음 달로 다른 모임 달로 간다.
export default function RecordPage({
  route,
  member,
  articles,
  loading,
  sessionQuestions,
  engagement,
  onAddClick,
  addModalOpen,
}: RecordPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [now] = useState(() => new Date());
  const currentMonth = getRecordCurrentMonth(now);
  const month = route.month ?? currentMonth;
  const [polls, setPolls] = useState<ConfirmedPoll[] | null>(null);
  // 배너 얼굴·카드·달력 모임 날이 서로 강조를 주고받는다 (G1)
  const [highlightedAuthor, setHighlightedAuthor] = useState<string | null>(
    null,
  );
  const [allFacesUp, setAllFacesUp] = useState(false);

  useEffect(() => {
    void getConfirmedPolls().then(setPolls);
  }, []);

  const groups = useMemo(() => groupRecordArticles(articles), [articles]);

  if (loading || polls === null) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper-bg font-paper-ui text-paper-soft">
        불러오는 중...
      </div>
    );
  }

  if (route.year !== null) {
    const years = getRecordYears(now);
    if (!years.includes(route.year))
      return <Navigate replace to={recordYearPath(years[0]!)} />;
    return (
      <div className="grid min-h-screen grid-cols-1 grid-rows-[auto_1fr] bg-paper-bg font-paper-ui text-paper-ink [grid-template-areas:'bar'_'main'] md:grid-cols-[76px_minmax(0,1fr)] md:grid-rows-1 md:[grid-template-areas:'rail_main']">
        <MobileTopBar isAdmin={member.is_admin} />
        <IconRail
          memberId={member.id}
          nickname={member.nickname}
          avatarUrl={member.avatar_url}
          isAdmin={member.is_admin}
        />
        <main className="min-w-0 px-4 pt-6 pb-9 [grid-area:main] md:px-7 md:pt-[22px] md:pb-[30px]">
          <YearView
            year={route.year}
            now={now}
            articles={articles}
            polls={polls}
            backMonth={getFromMonth(location.state) ?? currentMonth}
          />
        </main>
      </div>
    );
  }

  const cards = groups.get(month) ?? [];
  const selected = cards.find(({ id }) => id === route.id);
  if (route.id && !selected) {
    const article = articles.find(({ id }) => id === route.id);
    const articleMonth = article && getMeetingMonth(article.session);
    return (
      <Navigate
        replace
        to={{
          pathname: articleMonth
            ? recordPath(articleMonth, route.id)
            : recordPath(month),
          search: location.search,
          hash: articleMonth ? location.hash : "",
        }}
      />
    );
  }
  const meeting = getRecordMeeting(month, polls);
  const status = getRecordMonthStatus(meeting, cards.length, now);
  const upcoming = status === "upcoming";
  const monthNumber = Number(month.slice(5));
  const poll =
    polls.find(
      (item) =>
        item.year === Number(month.slice(0, 4)) &&
        item.month === monthNumber &&
        item.confirmed_date === meeting.representativeDate,
    ) ?? null;
  const emptyMessage = getEmptyMessage(status);

  return (
    <div
      style={
        {
          "--mc": `var(--color-month-${monthNumber})`,
          "--on": `var(--color-month-${monthNumber}-ink)`,
        } as CssVars
      }
      data-reading={!!selected}
      className="grid min-h-screen grid-cols-1 grid-rows-[auto_auto_auto_1fr] bg-paper-bg font-paper-ui text-paper-ink [grid-template-areas:'bar'_'banner'_'left'_'cards'] max-md:data-[reading=true]:grid-rows-[1fr] max-md:data-[reading=true]:[grid-template-areas:'cards'] max-md:data-[reading=true]:[&>:not(main)]:hidden md:grid-cols-[76px_264px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:[grid-template-areas:'rail_left_banner'_'rail_left_cards']"
    >
      <MobileTopBar isAdmin={member.is_admin} />
      <IconRail
        memberId={member.id}
        nickname={member.nickname}
        avatarUrl={member.avatar_url}
        isAdmin={member.is_admin}
      />
      <RecordContextPanel
        month={month}
        today={getRecordToday(now)}
        lastMonth={shiftRecordMonth(currentMonth, 1)}
        meeting={meeting}
        status={status}
        countdown={upcoming ? getRecordDayCountdown(meeting, now) : null}
        poll={poll}
        question={sessionQuestions[shiftRecordMonth(month, -1)]}
        onMonthChange={(delta) =>
          void navigate(recordPath(shiftRecordMonth(month, delta)))
        }
        onYearOpen={() =>
          void navigate(recordYearPath(Number(month.slice(0, 4))), {
            state: { from: month },
          })
        }
        onMeetingHover={setAllFacesUp}
      />
      <div className="px-4 pt-[22px] [grid-area:banner] md:max-w-[1010px] md:px-7">
        <MonthBanner
          month={month}
          articles={cards}
          highlightedAuthor={highlightedAuthor}
          allFacesUp={allFacesUp}
          selectedId={selected?.id}
          onHighlight={setHighlightedAuthor}
          countdown={upcoming ? getRecordDayCountdown(meeting, now) : null}
          onAddClick={onAddClick}
        />
      </div>
      <main
        data-reading={!!selected}
        className="min-w-0 px-4 pt-6 pb-9 [grid-area:cards] max-md:data-[reading=true]:p-0 md:max-w-[1010px] md:px-7"
      >
        {selected ? (
          <RecordReader
            article={selected}
            articles={cards}
            meeting={meeting}
            memberId={member.id}
            keyboardEnabled={!addModalOpen}
          />
        ) : (
          <>
            {emptyMessage && (
              <p className="py-10 text-center text-paper-soft">
                {emptyMessage}
              </p>
            )}
            <RecordCardGrid
              articles={cards}
              engagement={engagement}
              meeting={meeting}
              highlightedAuthor={highlightedAuthor}
              onHighlight={setHighlightedAuthor}
              upcoming={upcoming}
              onAddClick={onAddClick}
            />
          </>
        )}
      </main>
    </div>
  );
}
