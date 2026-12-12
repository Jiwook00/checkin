import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ActionDispatch,
} from "react";
import {
  INTRO_DURATION,
  INTRO_TEAR_GAP,
  introCounts,
  introMonthTitles,
  type IntroAction,
  type IntroPhase,
} from "../../lib/checkout-intro";
import type { YearReviewData, YearReviewStats } from "../../lib/year-review";
import type { CssVars } from "../record/cssVars";
import "./checkout.css";

const format = new Intl.NumberFormat("ko-KR");
const NATIVE = [
  "한",
  "두",
  "세",
  "네",
  "다섯",
  "여섯",
  "일곱",
  "여덟",
  "아홉",
  "열",
  "열한",
  "열두",
];

// 어두운 표지. 입장 화면과 연출을 그리고, 다 걷히면(done) 페이지가 내린다 (#314)
export default function CheckoutIntro({
  year,
  review,
  phase,
  dispatch,
}: {
  year: number;
  // 아직 받는 중이면 undefined. 버튼은 데이터를 받은 뒤에 눌린다
  review: YearReviewData | undefined;
  phase: Exclude<IntroPhase, "done">;
  dispatch: ActionDispatch<[IntroAction]>;
}) {
  const skip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (phase === "idle") return;
    const timer = setTimeout(
      () => dispatch({ type: "next" }),
      INTRO_DURATION[phase],
    );
    return () => clearTimeout(timer);
  }, [phase, dispatch]);

  useEffect(() => {
    if (phase !== "flip") return;
    window.scrollTo(0, 0);
    skip.current?.focus({ preventScroll: true });
  }, [phase]);

  // 표지가 있는 동안 뒤의 페이지가 스크롤되지 않는다
  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, []);

  const moving = phase === "flip" || phase === "race" || phase === "stamp";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${year} 체크아웃`}
      className={`fixed inset-0 z-50 overflow-hidden bg-stage-bg text-paper-bg ${
        phase === "lift"
          ? "checkout-lift checkout-drop-shadow rounded-b-3xl"
          : ""
      }`}
    >
      <div
        aria-hidden="true"
        className="checkout-spotlight pointer-events-none absolute top-[42%] left-1/2 size-[min(160vw,900px)] -translate-1/2 rounded-full"
      />
      <div
        aria-hidden="true"
        className="checkout-grain pointer-events-none absolute inset-0 opacity-50"
      />

      {phase === "idle" && (
        <IntroStart
          year={year}
          stats={review?.stats}
          onStart={() =>
            dispatch({
              type: "start",
              reduced: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches,
            })
          }
        />
      )}
      {phase === "flip" && review && <CalendarTear review={review} />}
      {phase === "race" && review && <NumberRace stats={review.stats} />}
      {(phase === "stamp" || phase === "lift") && review && (
        <Stamp year={year} stats={review.stats} />
      )}

      {moving && (
        <button
          ref={skip}
          type="button"
          onClick={() => dispatch({ type: "skip" })}
          className="absolute top-[max(16px,env(safe-area-inset-top))] right-[max(16px,env(safe-area-inset-right))] z-40 h-11 rounded-paper-pill border border-paper-bg/40 px-4 text-sm text-paper-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-bg lg:top-6 lg:right-7"
        >
          건너뛰기
        </button>
      )}
    </div>
  );
}

function IntroStart({
  year,
  stats,
  onStart,
}: {
  year: number;
  stats: YearReviewStats | undefined;
  onStart: () => void;
}) {
  const meetings = NATIVE[(stats?.meetings ?? 11) - 1] ?? stats?.meetings;
  return (
    <div className="absolute inset-0 overflow-y-auto">
      <div className="flex min-h-full flex-col items-center gap-[clamp(16px,3.3dvh,28px)] pt-[max(env(safe-area-inset-top),clamp(28px,8.5dvh,72px))] pr-[max(24px,env(safe-area-inset-right))] pb-[max(env(safe-area-inset-bottom),clamp(24px,5.7dvh,48px))] pl-[max(24px,env(safe-area-inset-left))] lg:justify-center lg:gap-9 lg:py-12">
        <p className="checkout-rise text-xs font-bold tracking-[0.2em] text-stage-soft lg:text-sm">
          CHECKIN · {year}
        </p>
        <div
          aria-hidden="true"
          className="checkout-book @container relative mt-[clamp(4px,1.9dvh,16px)] aspect-[210/276] w-[min(210px,26dvh)] shrink-0 rounded-[6px_14px_14px_6px] bg-paper-bg text-paper-ink lg:mt-0 lg:w-[260px]"
        >
          <div className="flex h-full flex-col justify-between py-[10.5cqw] pr-[9.5cqw] pl-[13.5cqw]">
            <span className="text-[max(10px,5.7cqw)] font-bold text-paper-soft">
              CHECKIN {year}
            </span>
            <span className="font-paper-display text-[29.5cqw] leading-none">
              {year}
            </span>
            <span className="min-h-[3.2em] text-[max(10px,5.7cqw)] leading-relaxed text-paper-soft">
              {stats && (
                <>
                  {stats.members}명 · {stats.meetings}번의 체크인
                  <br />
                  {stats.posts}편의 회고
                </>
              )}
            </span>
          </div>
          <span className="checkout-seal absolute top-[43%] right-[-8.5cqw] flex size-[25cqw] items-center justify-center rounded-full bg-month-12 font-paper-display text-[8.6cqw] text-paper-bg">
            C
          </span>
        </div>
        <div className="mt-[clamp(0px,1.4dvh,12px)] flex flex-col items-center gap-2.5 text-center lg:mt-0">
          <h2
            style={{ "--delay": "200ms" } as CssVars}
            className="checkout-rise text-[26px] leading-[1.35] font-black lg:text-[30px]"
          >
            {year}년, <br className="lg:hidden" />
            체크아웃할 시간이에요
          </h2>
          <p
            style={{ "--delay": "350ms" } as CssVars}
            className="checkout-rise text-sm leading-relaxed text-stage-soft lg:text-base"
          >
            {meetings} 번의 체크인을 돌아보고 <br className="lg:hidden" />한
            해를 마무리해요
          </p>
        </div>
        <button
          type="button"
          onClick={onStart}
          disabled={!stats}
          className="mt-auto h-14 w-full max-w-[420px] shrink-0 rounded-paper-pill bg-paper-bg text-[17px] font-black text-stage-bg transition-[transform,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-paper-bg disabled:opacity-60 lg:mt-0 lg:w-auto lg:px-9 lg:enabled:hover:-translate-y-0.5"
        >
          체크아웃 하기
        </button>
      </div>
    </div>
  );
}

function CalendarTear({ review }: { review: YearReviewData }) {
  const { year, months } = review;
  const titles = useMemo(() => introMonthTitles(review), [review]);
  // 뜯어 낸 장 수. 맨 위에 보이는 장과 아래 제목이 같은 달이다
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const timers = months
      .slice(1)
      .map((_, i) =>
        setTimeout(() => setShown(i + 1), (i + 1) * INTRO_TEAR_GAP),
      );
    return () => timers.forEach(clearTimeout);
  }, [months]);

  const month = months[shown]?.month;
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-7 px-6">
      <div
        aria-hidden="true"
        className="@container relative aspect-[3/4] w-[min(70vw,300px,42dvh)]"
      >
        <div className="absolute -inset-x-[3.3cqw] -top-[4.7cqw] z-30 flex h-[10cqw] items-center justify-around rounded-lg bg-stage-line px-[8cqw]">
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className="h-[7.3cqw] w-[3.3cqw] rounded-full bg-stage-soft"
            />
          ))}
        </div>
        <div className="checkout-drop-shadow absolute inset-[6px_-4px_-8px] rounded-[4px_4px_18px_18px] bg-paper-line" />
        {months.map(({ month }, i) => (
          <div
            key={month}
            style={
              {
                zIndex: 20 - i,
                "--mc": `var(--color-month-${month})`,
                "--on": `var(--color-month-${month}-ink)`,
              } as CssVars
            }
            className={`${i < shown ? "checkout-tear" : ""} absolute inset-0 flex flex-col justify-between rounded-[4px_4px_18px_18px] bg-(--mc) px-[8cqw] pt-[11.3cqw] pb-[8cqw] text-(--on)`}
          >
            <span className="text-[max(12px,5.3cqw)] font-bold">{year}</span>
            <span className="font-paper-display text-[56.7cqw] leading-[0.9]">
              {month}
            </span>
          </div>
        ))}
      </div>
      <p className="min-h-[1.6em] text-center text-[15px] text-stage-soft lg:text-lg">
        {titles[shown] ?? (month !== undefined ? `${month}월` : "")}
      </p>
    </div>
  );
}

// 시안처럼 18칸으로 끊어 올린다. 타이머라 단계 시간(INTRO_DURATION)과 같은 시계로 움직인다
function useCountUp(duration: number, steps = 18) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timers = Array.from({ length: steps }, (_, i) =>
      setTimeout(() => setStep(i + 1), ((i + 1) * duration) / steps),
    );
    return () => timers.forEach(clearTimeout);
  }, [duration, steps]);
  return 1 - (1 - step / steps) ** 3;
}

function NumberRace({ stats }: { stats: YearReviewStats }) {
  const progress = useCountUp(1000);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-4 lg:gap-[18px]">
      {introCounts(stats).map(({ value, unit }, i) => (
        <p
          key={unit}
          style={{ "--delay": `${i * 120}ms` } as CssVars}
          className="checkout-race flex flex-wrap items-baseline justify-center gap-x-3 lg:gap-x-3.5"
        >
          <span className="font-paper-display text-[clamp(52px,17vw,96px)] leading-none tabular-nums">
            {format.format(Math.round(value * progress))}
          </span>
          <span className="text-[clamp(17px,5vw,26px)] font-bold text-stage-soft">
            {unit}
          </span>
        </p>
      ))}
    </div>
  );
}

function Stamp({ year, stats }: { year: number; stats: YearReviewStats }) {
  return (
    <div className="checkout-shake absolute inset-0 flex flex-col items-center justify-center gap-6 px-6">
      <div className="checkout-stamp-ring @container flex aspect-square w-[min(76vw,360px,46dvh)] flex-col items-center justify-center gap-[1.7cqw] rounded-full border-[7px] border-stage-stamp text-stage-stamp lg:border-[10px]">
        <span className="text-[5cqw] font-black tracking-[0.2em]">
          CHECKED OUT
        </span>
        <span className="font-paper-display text-[33cqw] leading-none">
          {year}
        </span>
        <span className="text-[4.4cqw] font-black tracking-[0.1em]">
          {stats.members}명 · {stats.meetings}번의 체크인
        </span>
      </div>
      <p
        style={{ "--delay": "500ms" } as CssVars}
        className="checkout-rise text-lg font-bold lg:text-[22px]"
      >
        올해도 수고 많았어요
      </p>
    </div>
  );
}
