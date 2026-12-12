import { useEffect, useRef, useState } from "react";
import {
  hiddenShelfCount,
  isShelfItemCollapsed,
  SHELF_PREVIEW_COUNT,
  shelfAccentMonth,
} from "../../lib/checkout-peek";
import type { YearReviewData, YearReviewShelf } from "../../lib/year-review";
import type { CssVars } from "../record/cssVars";
import CheckoutPeek from "./CheckoutPeek";
import CheckoutSectionHeading from "./CheckoutSectionHeading";
import "./checkout.css";

const shelfId = (key: string) => `checkout-shelf-${key}`;

export default function CheckoutShelves({
  review,
}: {
  review: YearReviewData;
}) {
  const shelves = review.shelves.filter((shelf) => shelf.items.length > 0);
  const [peek, setPeek] = useState<{ shelf: string; index: number } | null>(
    null,
  );
  // 열어 본 항목은 닫아도 목록에 표시가 남는다
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const opener = useRef<HTMLElement | null>(null);
  const [active, setActive] = useState<string | undefined>(shelves[0]?.key);

  // 위 칩: 지금 화면 가운데에 있는 서랍을 눌린 표시로
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((entry) => entry.isIntersecting);
        if (hit) setActive(hit.target.getAttribute("data-shelf") ?? undefined);
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    document
      .querySelectorAll("[data-shelf]")
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [shelves.length]);

  if (shelves.length === 0) return null;

  const current = shelves.find((shelf) => shelf.key === peek?.shelf);
  const itemKey = (shelf: YearReviewShelf, index: number) =>
    `${shelf.key}:${index}`;
  const show = (shelf: YearReviewShelf, index: number) => {
    setPeek({ shelf: shelf.key, index });
    setSeen((before) => new Set(before).add(itemKey(shelf, index)));
    // 패널에서 접힌 항목까지 넘어가면 목록도 펼친다
    if (isShelfItemCollapsed(index, expanded.has(shelf.key)))
      setExpanded((before) => new Set(before).add(shelf.key));
  };

  return (
    <section
      aria-labelledby="checkout-shelves"
      className="flex flex-col gap-4 lg:gap-8"
    >
      <CheckoutSectionHeading
        id="checkout-shelves"
        number="02"
        name="올해의 ○○"
        title="회고에 나온 것들, 한 서랍에"
      />
      <p className="hidden text-base text-paper-soft lg:block">
        하나를 누르면 옆에 그 부분만 열려요. 사진이 있으면 사진도 같이.
      </p>
      <nav
        aria-label="서랍 바로가기"
        className="sticky top-0 z-10 -mx-4 flex gap-1.5 overflow-x-auto bg-paper-bg px-4 py-2 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden"
      >
        {shelves.map((shelf) => (
          <a
            key={shelf.key}
            href={`#${shelfId(shelf.key)}`}
            aria-current={active === shelf.key ? "true" : undefined}
            className="flex h-11 shrink-0 items-center rounded-paper-pill border border-paper-line px-3.5 text-[13px] text-paper-ink no-underline aria-[current]:border-paper-ink aria-[current]:bg-paper-ink aria-[current]:font-bold aria-[current]:text-paper-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
          >
            {shelf.title}
          </a>
        ))}
      </nav>
      <div className="grid gap-3 lg:grid-cols-3 lg:gap-4">
        {shelves.map((shelf) => {
          const isExpanded = expanded.has(shelf.key);
          const hidden = hiddenShelfCount(shelf.items, isExpanded);
          return (
            <section
              key={shelf.key}
              id={shelfId(shelf.key)}
              data-shelf={shelf.key}
              aria-labelledby={`${shelfId(shelf.key)}-title`}
              style={
                {
                  "--ac": `var(--color-month-${shelfAccentMonth(shelf.key)})`,
                } as CssVars
              }
              className="flex scroll-mt-16 flex-col rounded-paper-menu border border-paper-line bg-paper-card px-2 pt-3.5 pb-1.5 lg:rounded-paper-card lg:px-3 lg:pt-5.5 lg:pb-3"
            >
              <div className="flex items-baseline justify-between gap-2 border-b-2 border-(--ac) px-2 pb-2.5 lg:px-2.5 lg:pb-3">
                <h3
                  id={`${shelfId(shelf.key)}-title`}
                  className="text-[17px] font-black lg:text-xl"
                >
                  {shelf.title}
                </h3>
                <p className="text-xs text-paper-soft lg:text-[13px]">
                  {shelf.by}
                </p>
              </div>
              <ul role="list">
                {shelf.items.map((item, index) => {
                  const key = itemKey(shelf, index);
                  const isOpen =
                    peek?.shelf === shelf.key && peek.index === index;
                  const isSeen = seen.has(key);
                  return (
                    <li
                      key={key}
                      className={`border-b border-paper-context last:border-b-0 ${isShelfItemCollapsed(index, isExpanded) ? "max-lg:hidden" : ""}`}
                    >
                      <button
                        type="button"
                        data-index={index}
                        aria-haspopup="dialog"
                        aria-current={isOpen ? "true" : undefined}
                        onClick={(event) => {
                          opener.current = event.currentTarget;
                          show(shelf, index);
                        }}
                        className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-2.5 rounded-paper-field px-2 py-2.5 text-left hover:bg-paper-context focus-visible:outline-2 focus-visible:outline-paper-ink aria-[current]:bg-paper-menu lg:min-h-11 lg:px-2.5"
                      >
                        <span className="flex min-w-0 flex-col gap-px lg:gap-0.5">
                          <span className="text-[15px] font-bold wrap-anywhere">
                            {item.name}
                          </span>
                          <span className="text-xs text-paper-soft">
                            {item.meta}
                          </span>
                        </span>
                        {isSeen ? (
                          <>
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 16 16"
                              aria-hidden
                              className="shrink-0 text-(--ac)"
                            >
                              <path
                                d="M3 8.5l3.2 3.2L13 4.8"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                            <span className="sr-only">열어 봤어요</span>
                          </>
                        ) : (
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 16 16"
                            aria-hidden
                            className="shrink-0 text-paper-soft"
                          >
                            <path
                              d="M6 3l5 5-5 5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {hidden > 0 && (
                <button
                  type="button"
                  aria-expanded={false}
                  onClick={() => {
                    setExpanded((before) => new Set(before).add(shelf.key));
                    // 눌린 버튼이 사라지므로 새로 보이는 첫 항목으로 포커스를 옮긴다
                    requestAnimationFrame(() =>
                      document
                        .querySelector<HTMLElement>(
                          `#${shelfId(shelf.key)} [data-index="${SHELF_PREVIEW_COUNT}"]`,
                        )
                        ?.focus(),
                    );
                  }}
                  className="flex h-11 items-center justify-center text-[13px] font-bold text-paper-soft hover:text-paper-ink focus-visible:outline-2 focus-visible:outline-paper-ink lg:hidden"
                >
                  {hidden}개 더 보기
                </button>
              )}
            </section>
          );
        })}
      </div>
      <CheckoutPeek
        open={peek !== null && current !== undefined}
        kicker={current?.title ?? ""}
        items={(current?.items ?? []).map((item, index) => ({
          key: itemKey(current!, index),
          title: item.name,
          entries: [item.entry],
        }))}
        index={peek?.index ?? 0}
        year={review.year}
        people={review.people}
        accentMonth={current ? shelfAccentMonth(current.key) : 1}
        onIndexChange={(index) => current && show(current, index)}
        onClose={() => {
          setPeek(null);
          const element = opener.current;
          if (element?.isConnected) element.focus({ preventScroll: true });
        }}
      />
    </section>
  );
}
