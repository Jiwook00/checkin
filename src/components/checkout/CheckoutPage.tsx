import { useEffect, useReducer, useRef, useState } from "react";
import {
  introReducer,
  introSeen,
  markIntroSeen,
  tabStorage,
} from "../../lib/checkout-intro";
import { fetchYearReview } from "../../lib/year-review-query";
import type { YearReviewData } from "../../lib/year-review";
import type { VotePoll } from "../../types";
import type { CssVars } from "../record/cssVars";
import EmptyState from "../paper/EmptyState";
import CheckoutIntro from "./CheckoutIntro";
import CheckoutNumbers from "./CheckoutNumbers";
import CheckoutAwards from "./CheckoutAwards";
import CheckoutTimeline from "./CheckoutTimeline";
import CheckoutPlans from "./CheckoutPlans";
import CheckoutEnding from "./CheckoutEnding";
import CheckoutShelves from "./CheckoutShelves";
import CheckoutHighlights from "./CheckoutHighlights";

export default function CheckoutPage({
  activePoll,
  memberId,
}: {
  activePoll: VotePoll | null | "error" | undefined;
  memberId: string;
}) {
  const [review, setReview] = useState<YearReviewData | null | "error">();
  // 입장 화면과 연출 (#314). 같은 탭에서 이미 봤으면 바로 페이지
  const [introPhase, dispatchIntro] = useReducer(introReducer, undefined, () =>
    introSeen(tabStorage()) ? "done" : "idle",
  );
  const introOpen =
    introPhase !== "done" && review !== null && review !== "error";
  const page = useRef<HTMLElement>(null);
  const introWasOpen = useRef(introOpen);

  useEffect(() => {
    if (introPhase === "done") markIntroSeen(tabStorage());
  }, [introPhase]);

  useEffect(() => {
    if (introWasOpen.current && !introOpen)
      page.current?.focus({ preventScroll: true });
    introWasOpen.current = introOpen;
  }, [introOpen]);

  useEffect(() => {
    const request = new AbortController();
    void fetchYearReview(2026, request.signal).then(
      (data) => {
        if (!request.signal.aborted) setReview(data);
      },
      () => {
        if (!request.signal.aborted) setReview("error");
      },
    );
    return () => request.abort();
  }, []);

  return (
    <>
      {introPhase !== "done" && review !== null && review !== "error" && (
        <CheckoutIntro
          year={2026}
          review={review}
          phase={introPhase}
          dispatch={dispatchIntro}
        />
      )}
      <main
        ref={page}
        tabIndex={-1}
        inert={introOpen}
        className="min-h-dvh bg-paper-bg text-paper-ink outline-none"
      >
        <div className="mx-auto flex max-w-[1120px] flex-col gap-4 pt-[max(28px,env(safe-area-inset-top))] pr-[max(16px,env(safe-area-inset-right))] pb-[max(48px,env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))] lg:gap-24 lg:px-6 lg:pt-16 lg:pb-24">
          {review === undefined ? (
            <EmptyState kind="loading" title="체크아웃을 불러오는 중이에요" />
          ) : review === null ? (
            <EmptyState kind="empty" title="아직 체크아웃을 준비하고 있어요" />
          ) : review === "error" ? (
            <EmptyState kind="error" title="체크아웃을 불러오지 못했어요" />
          ) : (
            <>
              <CheckoutCover
                review={review}
                onReplay={
                  introPhase === "done"
                    ? () => dispatchIntro({ type: "replay" })
                    : undefined
                }
              />
              <CheckoutNumbers review={review} />
              <CheckoutShelves review={review} />
              <CheckoutHighlights review={review} />
              <CheckoutAwards review={review} />
              <CheckoutTimeline review={review} />
              <CheckoutPlans review={review} />
              <CheckoutEnding activePoll={activePoll} memberId={memberId} />
            </>
          )}
        </div>
      </main>
    </>
  );
}

function CheckoutCover({
  review,
  onReplay,
}: {
  review: YearReviewData;
  onReplay?: () => void;
}) {
  const { year, months, stats } = review;
  const first = months.at(0)?.month;
  const last = months.at(-1)?.month;
  return (
    <header className="flex flex-col gap-4 border-b-2 border-paper-ink pb-5 lg:gap-7 lg:pb-11">
      <div className="flex flex-wrap items-center justify-between gap-3 text-paper-soft lg:text-sm">
        <p className="text-[11px] font-bold tracking-widest lg:text-sm">
          CHECKIN · {year} 체크아웃
        </p>
        {first !== undefined && last !== undefined && (
          <p className="hidden lg:block">
            {year}.{String(first).padStart(2, "0")} – {year}.
            {String(last).padStart(2, "0")}
            {last === 11 && " · 12월 회고는 모임 뒤에 추가"}
          </p>
        )}
        {onReplay && (
          <button
            type="button"
            onClick={onReplay}
            className="h-11 rounded-paper-pill border border-paper-ink px-4 text-sm font-bold text-paper-ink lg:order-last"
          >
            연출 다시 보기
          </button>
        )}
      </div>
      <ol
        aria-hidden="true"
        className="grid grid-cols-6 gap-[5px] lg:grid-cols-11 lg:gap-2"
      >
        {months.map(({ month }) => (
          <li
            key={month}
            style={
              {
                "--mc": `var(--color-month-${month})`,
                "--on": `var(--color-month-${month}-ink)`,
              } as CssVars
            }
            className="flex aspect-[3/4] flex-col justify-end rounded-md bg-(--mc) p-[5px] text-(--on) lg:justify-between lg:rounded-[10px] lg:p-2.5"
          >
            <span className="hidden text-xs font-bold lg:block">{year}</span>
            <span className="font-paper-display text-xl leading-none lg:text-[34px]">
              {month}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-2 lg:gap-5">
        <h1 className="text-4xl leading-[1.12] font-black tracking-tight lg:text-[64px]">
          {year}, 우리가 <br className="lg:hidden" />쓴 열한 장
        </h1>
        <p className="max-w-[720px] text-sm leading-relaxed text-paper-soft lg:text-xl">
          {stats.members}명이 남긴 회고 {stats.posts}편을 한 권으로 묶었어요.
          <span className="hidden lg:inline">
            {" "}
            무엇을 먹고, 듣고, 만들고, 고민했는지.
          </span>
        </p>
      </div>
    </header>
  );
}
