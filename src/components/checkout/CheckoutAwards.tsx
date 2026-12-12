import { useState } from "react";
import {
  allAwardsOpen,
  awardMonth,
  toggleAllAwards,
  winnersLabel,
} from "../../lib/checkout-awards";
import type { YearReviewData } from "../../lib/year-review";
import type { CssVars } from "../record/cssVars";
import CheckoutAvatar from "./CheckoutAvatar";
import CheckoutSectionHeading from "./CheckoutSectionHeading";
import "./checkout-awards.css";

// 꽃가루 14개: 카드 가운데에서 둥글게 퍼진다. 카드 안에서만 보이게 카드가 넘침을 자른다
const CONFETTI_MONTHS = [1, 7, 8, 3, 2, 9, 6];
const CONFETTI = Array.from({ length: 14 }, (_, k) => {
  const angle = (k / 14) * Math.PI * 2;
  const radius = 54 + (k % 3) * 22;
  return {
    style: {
      "--dx": `${Math.round(Math.cos(angle) * radius)}px`,
      "--dy": `${Math.round(Math.sin(angle) * radius - 24)}px`,
      "--mc": `var(--color-month-${CONFETTI_MONTHS[k % CONFETTI_MONTHS.length]})`,
      "--delay": `${(k % 4) * 30}ms`,
    } as CssVars,
  };
});

export default function CheckoutAwards({ review }: { review: YearReviewData }) {
  const { awards, people, year } = review;
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  if (!awards.length) return null;

  const ids = awards.map((award) => award.id);
  const everyOpen = allAwardsOpen(opened, ids);
  const toggle = (id: string) =>
    setOpened((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <section
      aria-labelledby="checkout-awards"
      className="mt-6 flex flex-col gap-4 lg:mt-0 lg:gap-8"
    >
      <div className="flex flex-col gap-1 lg:gap-2">
        <CheckoutSectionHeading
          id="checkout-awards"
          number="05"
          name={`${year} 체크인 어워드`}
          title="올해의 기록상"
        />
        <p className="text-[13px] text-paper-soft lg:text-base">
          봉투를 하나씩 눌러 열어 보세요.
          <span className="hidden lg:inline">
            {" "}
            모임에서 같이 열면 더 재밌어요.
          </span>
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-xs text-paper-soft lg:text-sm">
          {awards.length}개 중 {awards.filter((a) => opened.has(a.id)).length}개
          열었어요
        </p>
        <button
          type="button"
          onClick={() => setOpened(toggleAllAwards(opened, ids))}
          className="h-11 rounded-paper-field border border-paper-ink px-[18px] text-sm font-bold text-paper-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-paper-ink"
        >
          {everyOpen ? "모두 닫기" : "한 번에 모두 열기"}
        </button>
      </div>
      <ul
        role="list"
        className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-4"
      >
        {awards.map((award, index) => {
          const isOpen = opened.has(award.id);
          const month = awardMonth(index);
          return (
            <li key={award.id} className="min-w-0">
              <button
                type="button"
                aria-pressed={isOpen}
                onClick={() => toggle(award.id)}
                style={{ "--mc": `var(--color-month-${month})` } as CssVars}
                className="relative flex h-full min-h-[132px] w-full flex-col gap-1.5 overflow-hidden rounded-[14px] border border-t-[5px] border-paper-line border-t-(--mc) bg-paper-card p-3 text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-paper-ink lg:min-h-[196px] lg:gap-3.5 lg:rounded-paper-card lg:p-[22px]"
              >
                <span className="text-[11px] leading-snug text-paper-soft lg:text-xs">
                  {award.rule}
                </span>
                <span className="text-base leading-snug font-black lg:text-[21px]">
                  {award.name}
                </span>
                {isOpen ? (
                  <>
                    <span className="checkout-award-winner mt-auto flex items-center gap-1.5 lg:gap-2.5">
                      <span className="flex shrink-0 -space-x-2">
                        {award.winners.slice(0, 3).map((who) => (
                          <CheckoutAvatar
                            key={who}
                            people={people}
                            who={who}
                            size="award"
                          />
                        ))}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="text-[13px] font-black lg:text-[17px]">
                          {winnersLabel(award.winners)}
                        </span>
                        <span className="text-[11px] text-paper-soft lg:text-[13px]">
                          {award.stat}
                        </span>
                      </span>
                    </span>
                    <span aria-hidden="true">
                      {CONFETTI.map(({ style }, k) => (
                        <span
                          key={k}
                          style={style}
                          className="checkout-confetti pointer-events-none absolute top-[45%] left-1/2 h-3 w-2 rounded-xs bg-(--mc)"
                        />
                      ))}
                    </span>
                  </>
                ) : (
                  <span className="mt-auto flex items-center gap-1.5 text-xs font-bold text-paper-soft lg:gap-2 lg:text-sm">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 20 20"
                      aria-hidden="true"
                      className="shrink-0"
                    >
                      <rect
                        x="2.5"
                        y="4.5"
                        width="15"
                        height="11"
                        rx="2"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M3 5.5l7 5 7-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                    눌러서 열기
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
