import { useEffect, useRef, useState } from "react";
import type {
  YearReviewData,
  YearReviewMonth,
  YearReviewStats,
} from "../../lib/year-review";
import type { CssVars } from "../record/cssVars";
import CheckoutSectionHeading from "./CheckoutSectionHeading";
import "./checkout.css";

const format = new Intl.NumberFormat("ko-KR");

export default function CheckoutNumbers({
  review,
}: {
  review: YearReviewData;
}) {
  return (
    <section
      aria-labelledby="checkout-numbers"
      className="flex flex-col gap-4 lg:gap-8"
    >
      <CheckoutSectionHeading
        id="checkout-numbers"
        number="01"
        name={`숫자로 본 ${review.year}`}
        title="올해 우리 모임은"
      />
      <StatCards stats={review.stats} />
      <MonthlyBars months={review.months} />
    </section>
  );
}

function StatCards({ stats }: { stats: YearReviewStats }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const startedAt = performance.now();
    let frame = requestAnimationFrame(update);
    function update(now: number) {
      if (motion.matches) {
        setProgress(1);
        return;
      }
      const elapsed = Math.min(1, Math.max(0, (now - startedAt) / 1000));
      setProgress(1 - (1 - elapsed) ** 3);
      if (elapsed < 1) frame = requestAnimationFrame(update);
    }
    return () => cancelAnimationFrame(frame);
  }, []);

  const since = stats.engagementSince
    ? ` (${Number(stats.engagementSince.slice(5))}월부터)`
    : "";
  const cards = [
    { value: stats.meetings, label: "번의 모임", detail: "한 달에 한 번" },
    {
      value: stats.posts,
      label: "편의 회고",
      detail: `${stats.members}명이 쓴 글`,
    },
    { value: stats.chars, label: "자", detail: "공백을 뺀 글자 수" },
    {
      value: stats.comments + stats.reactions,
      label: "번의 말 걸기",
      detail: `댓글 ${format.format(stats.comments)} · 반응 ${format.format(stats.reactions)}${since}`,
    },
  ];

  return (
    <ul role="list" className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-4">
      {cards.map(({ value, label, detail }) => (
        <li
          key={label}
          className="flex min-w-0 flex-col gap-0.5 rounded-paper-card border border-paper-line bg-paper-card p-3.5 lg:gap-1.5 lg:p-6"
        >
          <div className="font-paper-display text-[32px] leading-none tabular-nums lg:text-[clamp(2rem,4.1vw,3.25rem)]">
            <span aria-hidden="true" className="motion-reduce:hidden">
              {format.format(Math.round(value * progress))}
            </span>
            <span className="motion-safe:sr-only">{format.format(value)}</span>
          </div>
          <p className="text-[13px] font-bold lg:text-base">{label}</p>
          <p className="hidden text-[13px] leading-snug text-paper-soft lg:block">
            {detail}
          </p>
        </li>
      ))}
    </ul>
  );
}

function MonthlyBars({ months }: { months: YearReviewMonth[] }) {
  const figure = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const chart = figure.current;
    if (!chart) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setInView(true);
      observer.disconnect();
    });
    observer.observe(chart);
    return () => observer.disconnect();
  }, []);

  const maxPosts = Math.max(0, ...months.map(({ posts }) => posts));
  const peakMonths = months.filter(({ posts }) => posts === maxPosts);

  return (
    <figure
      ref={figure}
      aria-labelledby="checkout-chart"
      className="rounded-paper-card border border-paper-line bg-paper-card p-3.5 lg:p-7"
    >
      <figcaption className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2 lg:mb-5">
        <span
          id="checkout-chart"
          className="text-[13px] font-bold lg:text-[17px]"
        >
          달마다 올라온 회고
        </span>
        {maxPosts > 0 && (
          <span className="hidden text-[13px] text-paper-soft lg:inline">
            {peakMonths.map(({ month }) => month).join("·")}월이 {maxPosts}
            편으로 가장 많았어요
          </span>
        )}
      </figcaption>
      <ol
        role="list"
        className="grid grid-flow-col auto-cols-fr gap-1 lg:gap-2.5"
      >
        {months.map(({ month, posts }, index) => (
          <li
            key={month}
            aria-label={`${month}월 ${posts}편`}
            className="flex min-w-0 flex-col items-center gap-1 lg:gap-2"
          >
            <div
              aria-hidden="true"
              className="flex h-[84px] w-full items-end pt-4 lg:h-44 lg:pt-7"
            >
              <div
                style={
                  {
                    "--mc": `var(--color-month-${month})`,
                    "--bar-size": `${(posts / (maxPosts || 1)) * 100}%`,
                    "--bar-delay": `${index * 75}ms`,
                  } as CssVars
                }
                className="relative h-(--bar-size) w-full"
              >
                <span className="absolute inset-x-0 bottom-full text-center font-paper-display text-xs leading-4 lg:text-lg lg:leading-7">
                  {posts}
                </span>
                <div
                  data-visible={inView}
                  className="checkout-bar h-full origin-bottom rounded-t-sm rounded-b-[1px] bg-(--mc) lg:rounded-t-lg lg:rounded-b-xs"
                />
              </div>
            </div>
            <span
              aria-hidden="true"
              className="text-[10px] text-paper-soft lg:text-[13px]"
            >
              {month}
              <span className="hidden lg:inline">월</span>
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
