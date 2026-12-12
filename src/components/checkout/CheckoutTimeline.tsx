import { Link } from "react-router-dom";
import { timelineCellTitle } from "../../lib/checkout-awards";
import { recordPath } from "../../lib/record-route";
import type { YearReviewData } from "../../lib/year-review";
import type { CssVars } from "../record/cssVars";
import CheckoutAvatar from "./CheckoutAvatar";
import CheckoutSectionHeading from "./CheckoutSectionHeading";

// 06 제목으로 읽는 열한 달 (#313)
// 넓은 화면은 사람 × 열한 달 표, 폰은 사람마다 달 카드가 한 장씩 넘어가는 가로 줄
export default function CheckoutTimeline({
  review,
}: {
  review: YearReviewData;
}) {
  const { timeline, months, people, year } = review;
  if (!timeline.length || !months.length) return null;

  return (
    <section
      aria-labelledby="checkout-timeline"
      className="mt-6 flex flex-col gap-4 lg:mt-0 lg:gap-8"
    >
      <CheckoutSectionHeading
        id="checkout-timeline"
        number="06"
        name="제목으로 읽는 열한 달"
        title="제목만 이어 붙여도 한 해가 보여요"
      />
      <div className="flex flex-col gap-4 lg:gap-3.5">
        <div
          aria-hidden="true"
          className="hidden grid-cols-[96px_1fr] gap-1.5 lg:grid"
        >
          <span />
          <div className="grid grid-cols-11 gap-1.5">
            {months.map(({ month }) => (
              <span
                key={month}
                className="text-center text-xs font-bold text-paper-soft"
              >
                {month}월
              </span>
            ))}
          </div>
        </div>
        {timeline.map((row) => (
          <div
            key={row.who}
            role="group"
            aria-label={`${row.who}의 열한 달`}
            className="flex flex-col gap-2 lg:grid lg:grid-cols-[96px_1fr] lg:items-stretch lg:gap-1.5"
          >
            <div className="flex items-center gap-2 lg:items-start lg:pt-2.5">
              <CheckoutAvatar people={people} who={row.who} size="row" />
              <span className="text-sm font-bold">{row.who}</span>
              <span className="text-xs text-paper-soft lg:hidden">
                · 옆으로 밀기
              </span>
            </div>
            <ol
              role="list"
              data-scroll-strip
              className="-mx-4 flex snap-x scroll-px-4 gap-1.5 overflow-x-auto overscroll-x-contain px-4 pb-1.5 lg:mx-0 lg:grid lg:grid-cols-11 lg:overflow-visible lg:p-0"
            >
              {months.map(({ month }, i) => {
                const cell = row.cells[i];
                const label = `${month}월`;
                return (
                  <li
                    key={month}
                    className={`relative snap-start ${cell ? "w-[104px] flex-none" : "w-14 flex-none"} lg:w-auto lg:min-w-0`}
                  >
                    {cell ? (
                      <Link
                        to={recordPath(
                          `${year}-${String(month).padStart(2, "0")}`,
                          cell.retroId,
                        )}
                        style={
                          { "--mc": `var(--color-month-${month})` } as CssVars
                        }
                        className="flex h-full min-h-[84px] flex-col gap-1 rounded-[10px] border border-t-4 border-paper-line border-t-(--mc) bg-paper-card p-2 text-paper-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-paper-ink lg:min-h-[104px] lg:px-2 lg:py-2.5"
                      >
                        <span className="text-[11px] font-bold text-paper-soft lg:sr-only">
                          {label}
                        </span>
                        <span className="text-[13px] leading-snug break-keep lg:text-xs lg:leading-[1.45]">
                          {timelineCellTitle(cell)}
                        </span>
                      </Link>
                    ) : (
                      <div className="flex h-full min-h-[84px] flex-col gap-1 rounded-[10px] border border-dashed border-paper-line p-2 lg:min-h-[104px]">
                        <span className="text-[11px] font-bold text-paper-faint lg:sr-only">
                          {label}
                        </span>
                        <span className="sr-only">글 없음</span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
      <p className="text-[13px] text-paper-soft">
        제목을 &ldquo;N월 회고&rdquo;로 쓰는 사람은 첫 소제목으로 대신 채웠어요.
        제목을 누르면 그 회고가 열려요.
      </p>
    </section>
  );
}
