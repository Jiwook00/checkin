import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import type { ArticleRefreshStatus } from "../../lib/article-refresh";
import { appNow } from "../../lib/clock";
import {
  getMeetingMonth,
  getRecordCurrentMonth,
  getRecordMeeting,
  getRecordMonthStatus,
  getRecordOpenMonth,
  getRecordSchedule,
  getRecordToday,
  type RecordPendingPoll,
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
import { canPrefetchRetrospectiveBody } from "../../lib/retrospectives";
import {
  getConfirmedPolls,
  getPendingPolls,
  type ConfirmedPoll,
} from "../../lib/vote";
import type {
  Announcement,
  Retrospective,
  RetrospectiveBody,
  RetrospectiveEngagement,
  SessionQuestions,
} from "../../types";
import type { CssVars } from "./cssVars";
import MonthBanner from "./MonthBanner";
import RecordCardGrid from "./RecordCardGrid";
import RecordContextPanel from "./RecordContextPanel";
import YearView from "./YearView";
import EmptyState from "../paper/EmptyState";
import { loadRecordReader } from "../../lib/screens";
import { isCheckoutBannerVisible } from "../../lib/checkout-banner";

// react-markdown은 글을 열 때만 쓴다. 첫 화면 코드에서 뺀다 (#280)
const RecordReader = lazy(loadRecordReader);

interface RecordPageProps {
  route: ReturnType<typeof parseRecordPath>;
  memberId: string;
  isAdmin: boolean;
  articles: Retrospective[];
  loading: boolean;
  articlesError: string | null;
  sessionQuestions: SessionQuestions;
  engagement: Record<string, RetrospectiveEngagement>;
  onAddClick: () => void;
  addModalOpen: boolean;
  announcement: Announcement | null;
  onEdit: (article: Retrospective) => void;
  onDelete: (id: string) => Promise<void>;
  refreshStatus: ArticleRefreshStatus | undefined;
  onRefresh: (id: string) => Promise<void>;
  // 지금 연 글의 본문 (#278)
  body: RetrospectiveBody | "error" | undefined;
  onRetryBody: () => void;
  onPrefetchBody: (id: string) => Promise<void>;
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

// / — 이번 모임 달 화면. 달력의 이전·다음 달로 다른 모임 달로 간다.
export default function RecordPage({
  route,
  memberId,
  isAdmin,
  articles,
  loading,
  articlesError,
  sessionQuestions,
  engagement,
  onAddClick,
  addModalOpen,
  announcement,
  onEdit,
  onDelete,
  refreshStatus,
  onRefresh,
  body,
  onRetryBody,
  onPrefetchBody,
}: RecordPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [now] = useState(appNow);
  const currentMonth = getRecordCurrentMonth(now);
  const [polls, setPolls] = useState<ConfirmedPoll[] | null>(null);
  const [pollsError, setPollsError] = useState(false);
  const [pendingPolls, setPendingPolls] = useState<RecordPendingPoll[]>([]);
  // 처음 열리는 달은 날짜가 확정된 모임을 따른다 (#190). 투표를 불러오기 전에는 쓰지 않는다
  const openMonth = polls ? getRecordOpenMonth(now, polls) : currentMonth;
  const month = route.month ?? openMonth;
  // 배너 얼굴·카드·달력 모임 날이 서로 강조를 주고받는다 (G1)
  const [highlightedAuthor, setHighlightedAuthor] = useState<string | null>(
    null,
  );
  const [allFacesUp, setAllFacesUp] = useState(false);
  // 카드·얼굴을 눌러 화면이 바뀌면 mouseleave·blur가 오지 않아 강조가 남는다. 글이 바뀌면 비운다
  const [seenArticleId, setSeenArticleId] = useState(route.id);
  if (seenArticleId !== route.id) {
    setSeenArticleId(route.id);
    setHighlightedAuthor(null);
    setAllFacesUp(false);
  }

  useEffect(() => {
    void Promise.all([getConfirmedPolls(), getPendingPolls()]).then(
      ([confirmed, pending]) => {
        setPendingPolls(pending);
        setPolls(confirmed);
      },
      () => setPollsError(true),
    );
  }, []);

  const groups = useMemo(() => groupRecordArticles(articles), [articles]);
  const showMonth =
    !loading &&
    !articlesError &&
    !pollsError &&
    polls !== null &&
    route.year === null &&
    !route.id;

  useEffect(() => {
    if (!showMonth || !canPrefetchRetrospectiveBody()) return;

    const months = [
      month,
      shiftRecordMonth(month, -1),
      shiftRecordMonth(month, 1),
    ];
    let cancelled = false;
    let cancelIdle: (() => void) | undefined;
    const prefetch = async () => {
      // 보이는 달을 먼저 받고, 다른 화면으로 가면 남은 요청을 보내지 않는다.
      for (const session of months) {
        for (const { id } of groups.get(session) ?? []) {
          if (cancelled || !canPrefetchRetrospectiveBody()) return;
          await onPrefetchBody(id);
        }
      }
    };

    const frame = requestAnimationFrame(() => {
      if (typeof window.requestIdleCallback === "function") {
        const idle = window.requestIdleCallback(() => void prefetch());
        cancelIdle = () => window.cancelIdleCallback(idle);
      } else {
        const timer = window.setTimeout(() => void prefetch(), 0);
        cancelIdle = () => window.clearTimeout(timer);
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      cancelIdle?.();
    };
  }, [groups, month, onPrefetchBody, showMonth]);

  if (articlesError || pollsError) {
    return (
      <p role="alert" className="px-4 py-20 text-center text-sm text-error">
        {articlesError ?? "모임 일정을 불러오지 못했어요."}
      </p>
    );
  }

  if (loading || polls === null) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper-bg font-paper-ui text-paper-soft">
        불러오는 중...
      </div>
    );
  }

  if (route.year !== null) {
    const years = getRecordYears(now, openMonth);
    if (!years.includes(route.year))
      return <Navigate replace to={recordYearPath(years[0]!)} />;
    return (
      <div className="font-paper-ui text-paper-ink">
        <main className="min-w-0 px-4 pt-6 pb-9 md:px-7 md:pt-[22px] md:pb-[30px]">
          <YearView
            year={route.year}
            years={years}
            now={now}
            articles={articles}
            polls={polls}
            backMonth={getFromMonth(location.state) ?? openMonth}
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
  const schedule = getRecordSchedule(month, now, polls, pendingPolls);
  const monthNumber = Number(month.slice(5));
  const poll =
    polls.find(
      (item) =>
        item.year === Number(month.slice(0, 4)) &&
        item.month === monthNumber &&
        item.confirmed_date === meeting.date,
    ) ?? null;
  const emptyMessage = schedule.deciding ? undefined : getEmptyMessage(status);

  return (
    <div
      style={
        {
          "--mc": `var(--color-month-${monthNumber})`,
          "--on": `var(--color-month-${monthNumber}-ink)`,
        } as CssVars
      }
      data-reading={!!selected}
      className="grid min-h-app grid-cols-1 grid-rows-[auto_auto_1fr] font-paper-ui text-paper-ink [grid-template-areas:'banner'_'left'_'cards'] max-md:data-[reading=true]:grid-rows-[1fr] max-md:data-[reading=true]:[grid-template-areas:'cards'] max-md:data-[reading=true]:[&>:not(main)]:hidden md:grid-cols-[264px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:[grid-template-areas:'left_banner'_'left_cards']"
    >
      <RecordContextPanel
        month={month}
        currentMonth={openMonth}
        today={getRecordToday(now)}
        lastMonth={shiftRecordMonth(currentMonth, 1)}
        meeting={meeting}
        status={status}
        countdown={schedule.countdown}
        deciding={schedule.deciding}
        poll={poll}
        question={sessionQuestions[shiftRecordMonth(month, -1)]}
        announcement={announcement}
        checkout={isCheckoutBannerVisible(now)}
        onMonthChange={(delta) =>
          void navigate(recordPath(shiftRecordMonth(month, delta)))
        }
        onCurrentMonth={() => void navigate(recordPath(openMonth))}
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
          countdown={schedule.countdown}
          onAddClick={onAddClick}
          allowAdd={schedule.canAdd}
          vote={schedule.vote}
          isAdmin={isAdmin}
        />
      </div>
      <main
        data-reading={!!selected}
        className="min-w-0 px-4 pt-6 pb-9 [grid-area:cards] max-md:data-[reading=true]:p-0 md:max-w-[1010px] md:px-7"
      >
        {selected ? (
          <Suspense
            fallback={<EmptyState kind="loading" title="불러오는 중이에요" />}
          >
            <RecordReader
              key={selected.id}
              article={selected}
              body={body}
              onRetryBody={onRetryBody}
              articles={cards}
              meeting={meeting}
              memberId={memberId}
              onEdit={onEdit}
              onDelete={onDelete}
              refreshStatus={refreshStatus}
              onRefresh={onRefresh}
              keyboardEnabled={!addModalOpen}
            />
          </Suspense>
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
              onPrefetch={onPrefetchBody}
              canAdd={schedule.canAdd}
              onAddClick={onAddClick}
            />
          </>
        )}
      </main>
    </div>
  );
}
