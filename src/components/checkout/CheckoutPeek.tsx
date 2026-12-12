import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  entryReadPath,
  personTone,
  shouldDismissSheet,
  stepPeekIndex,
  swipeIntent,
} from "../../lib/checkout-peek";
import type { YearReviewEntry } from "../../lib/year-review";
import type { CssVars } from "../record/cssVars";

/** 패널에 담기는 한 항목. 글이 여러 편이면 entries에 모두 담는다 (03·04 코너) */
export interface PeekItem {
  key: string;
  title: string;
  entries: YearReviewEntry[];
}

interface CheckoutPeekProps {
  open: boolean;
  // "게임 · 1 / 6"의 앞부분
  kicker: string;
  items: PeekItem[];
  index: number;
  year: number;
  // 멤버 순서. 사람 동그라미 색을 정한다
  people: string[];
  // 인용선 색으로 쓰는 달 색 번호(1~12)
  accentMonth: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * 넓은 화면은 오른쪽 옆 패널, 폰은 아래에서 올라오는 시트다.
 * 네이티브 `<dialog>`라 Esc·포커스 가둠이 되고, 닫을 때 연 쪽으로 포커스를 돌려주는 일은 부르는 쪽이 맡는다.
 */
export default function CheckoutPeek({
  open,
  kicker,
  items,
  index,
  year,
  people,
  accentMonth,
  onIndexChange,
  onClose,
}: CheckoutPeekProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const pressedBackdrop = useRef(false);
  const openRef = useRef(open);
  const onCloseRef = useRef(onClose);
  const drag = useRef<{ y: number; at: number } | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const item = items[index];

  useEffect(() => {
    openRef.current = open;
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
    if (!open) return;
    title.current?.focus({ preventScroll: true });
    // 뒤 페이지가 같이 움직이지 않게 한다
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, [open]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const handleClose = () => {
      element.style.transform = "";
      element.style.transition = "";
      if (!element.open && openRef.current) onCloseRef.current();
    };
    element.addEventListener("close", handleClose);
    return () => element.removeEventListener("close", handleClose);
  }, []);

  // 항목이 바뀌면 본문을 맨 위로
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [item?.key]);

  const count = items.length;
  const step = (delta: -1 | 1) => {
    const next = stepPeekIndex(index, delta, count);
    if (next !== index) onIndexChange(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft") step(-1);
    else if (event.key === "ArrowRight") step(1);
  };

  // 폰: 위쪽 손잡이를 아래로 끌어 닫는다
  const closeSheet = () => {
    const element = dialog.current;
    if (!element) return;
    if (window.matchMedia(REDUCED_MOTION).matches) {
      element.close();
      return;
    }
    element.style.transition = "transform 180ms ease-out";
    element.style.transform = "translateY(100%)";
    window.setTimeout(() => element.close(), 180);
  };
  const dragStart = (event: PointerEvent<HTMLElement>) => {
    if (event.target instanceof Element && event.target.closest("button"))
      return;
    drag.current = { y: event.clientY, at: event.timeStamp };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (dialog.current) dialog.current.style.transition = "";
  };
  const dragMove = (event: PointerEvent<HTMLElement>) => {
    if (!drag.current || !dialog.current) return;
    const dy = Math.max(0, event.clientY - drag.current.y);
    dialog.current.style.transform = `translateY(${dy}px)`;
  };
  const dragEnd = (event: PointerEvent<HTMLElement>) => {
    const start = drag.current;
    drag.current = null;
    const element = dialog.current;
    if (!start || !element) return;
    const dy = event.clientY - start.y;
    const velocity = dy / Math.max(1, event.timeStamp - start.at);
    if (event.type === "pointerup" && shouldDismissSheet(dy, velocity)) {
      closeSheet();
      return;
    }
    element.style.transition = "transform 160ms ease-out";
    element.style.transform = "";
  };

  // 폰: 본문을 좌우로 밀어 다음·이전 항목
  const swipeStart = (event: PointerEvent<HTMLElement>) => {
    const lock =
      event.target instanceof Element &&
      event.target.closest("[data-swipe-lock]");
    swipe.current =
      event.pointerType === "mouse" || lock
        ? null
        : { x: event.clientX, y: event.clientY };
  };
  const swipeEnd = (event: PointerEvent<HTMLElement>) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const intent = swipeIntent(
      event.clientX - start.x,
      event.clientY - start.y,
    );
    if (intent) step(intent === "next" ? 1 : -1);
  };

  const single = item?.entries.length === 1 ? item.entries[0] : undefined;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === dialog.current;
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && event.target === dialog.current)
          dialog.current?.close();
      }}
      style={{ "--ac": `var(--color-month-${accentMonth})` } as CssVars}
      className="checkout-peek fixed inset-x-0 top-auto right-0 bottom-0 left-0 m-0 h-[min(720px,88dvh)] max-h-none w-full max-w-none overflow-hidden rounded-t-[22px] bg-paper-card text-paper-ink shadow-[0_-10px_30px_rgb(36_31_26/0.18)] backdrop:bg-paper-ink/35 open:flex open:flex-col lg:top-0 lg:left-auto lg:h-dvh lg:w-[460px] lg:rounded-none lg:border-l lg:border-paper-line lg:shadow-[-12px_0_32px_rgb(36_31_26/0.10)] lg:backdrop:bg-paper-ink/10"
    >
      {open && item && (
        <>
          <div
            onPointerDown={dragStart}
            onPointerMove={dragMove}
            onPointerUp={dragEnd}
            onPointerCancel={dragEnd}
            className="flex touch-none justify-center pt-2.5 pb-1 lg:hidden"
          >
            <span
              aria-hidden="true"
              className="h-[5px] w-10 rounded-full bg-paper-line"
            />
          </div>
          <div
            onPointerDown={dragStart}
            onPointerMove={dragMove}
            onPointerUp={dragEnd}
            onPointerCancel={dragEnd}
            className="flex touch-none items-center justify-between gap-2 py-1 pr-2 pl-5 lg:touch-auto lg:border-b lg:border-paper-context lg:px-6 lg:py-5"
          >
            <p
              aria-live="polite"
              className="min-w-0 truncate text-xs text-paper-soft lg:text-[13px]"
            >
              {kicker} · {index + 1} / {count}
              {count > 1 && (
                <span className="lg:hidden"> · 옆으로 밀어 다음</span>
              )}
            </p>
            <div className="flex shrink-0 gap-1">
              <PeekArrow
                label="이전 항목"
                direction="prev"
                disabled={index === 0}
                onClick={() => step(-1)}
              />
              <PeekArrow
                label="다음 항목"
                direction="next"
                disabled={index >= count - 1}
                onClick={() => step(1)}
              />
              <button
                type="button"
                aria-label="닫기"
                onClick={() => dialog.current?.close()}
                className="grid size-11 place-items-center rounded-paper-day text-paper-ink hover:bg-paper-context focus-visible:outline-2 focus-visible:outline-paper-ink"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
                  <path
                    d="M3 3l10 10M13 3L3 13"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          </div>
          <div
            ref={body}
            onPointerDown={swipeStart}
            onPointerUp={swipeEnd}
            onPointerCancel={() => (swipe.current = null)}
            className="flex min-h-0 flex-1 touch-pan-y flex-col gap-5 overflow-y-auto overscroll-contain px-5 pt-1.5 pb-[max(20px,env(safe-area-inset-bottom))] lg:px-7 lg:pt-7"
          >
            <h2
              ref={title}
              id={titleId}
              tabIndex={-1}
              className="text-2xl leading-tight font-black tracking-tight outline-none lg:text-[28px]"
            >
              {item.title}
            </h2>
            {item.entries.map((entry) => (
              <PeekEntry
                key={`${entry.retroId}:${entry.excerpt}`}
                entry={entry}
                year={year}
                tone={personTone(people, entry.who)}
                showLink={!single}
              />
            ))}
          </div>
          {single && (
            <div className="border-t border-paper-context px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] lg:px-7 lg:pt-5 lg:pb-7">
              <ReadLink year={year} entry={single} />
            </div>
          )}
        </>
      )}
    </dialog>
  );
}

function PeekArrow({
  label,
  direction,
  disabled,
  onClick,
}: {
  label: string;
  direction: "prev" | "next";
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-paper-day border border-paper-line bg-paper-bg text-paper-ink hover:border-paper-ink focus-visible:outline-2 focus-visible:outline-paper-ink disabled:cursor-not-allowed disabled:opacity-40"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
        <path
          d={direction === "prev" ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function ReadLink({ year, entry }: { year: number; entry: YearReviewEntry }) {
  return (
    <Link
      to={entryReadPath(year, entry)}
      className="flex h-[52px] items-center justify-center rounded-paper-menu bg-paper-ink text-[15px] font-bold text-paper-white no-underline hover:bg-paper-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink lg:h-12"
    >
      이 회고 전체 읽기
      <span className="sr-only">: {entry.title}</span>
    </Link>
  );
}

function PeekEntry({
  entry,
  year,
  tone,
  showLink,
}: {
  entry: YearReviewEntry;
  year: number;
  tone: number;
  showLink: boolean;
}) {
  return (
    <section className="flex flex-col gap-3.5 lg:gap-[18px]">
      <p className="flex items-center gap-2 text-[13px] text-paper-soft lg:text-sm">
        <span
          aria-hidden="true"
          style={
            {
              "--mc": `var(--color-month-${tone})`,
              "--on": `var(--color-month-${tone}-ink)`,
            } as CssVars
          }
          className="grid size-6 shrink-0 place-items-center rounded-full bg-(--mc) text-[11px] font-bold text-(--on)"
        >
          {[...entry.who][0]}
        </span>
        <span>
          {entry.who} · {entry.month}월 회고 「{entry.title}」
        </span>
      </p>
      {entry.images.length > 0 && <PeekPhotos entry={entry} />}
      <blockquote className="border-l-[3px] border-(--ac) pl-3.5 text-[15px] leading-[1.8] whitespace-pre-line lg:py-1 lg:pl-[18px] lg:text-base">
        {entry.excerpt}
      </blockquote>
      {showLink && <ReadLink year={year} entry={entry} />}
    </section>
  );
}

/** 사진은 폭 100%·16:9로 자른다. 여러 장이면 가로로 넘기고 점으로 위치를 알린다 */
function PeekPhotos({ entry }: { entry: YearReviewEntry }) {
  const [page, setPage] = useState(0);
  const total = entry.images.length;
  return (
    <div className="flex flex-col gap-2">
      <div
        data-swipe-lock={total > 1 ? "" : undefined}
        role={total > 1 ? "group" : undefined}
        aria-label={total > 1 ? `사진 ${page + 1} / ${total}` : undefined}
        onScroll={(event) => {
          const { scrollLeft, clientWidth } = event.currentTarget;
          setPage(Math.round(scrollLeft / Math.max(1, clientWidth)));
        }}
        className={`flex rounded-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${total > 1 ? "snap-x snap-mandatory overflow-x-auto overscroll-x-contain" : "overflow-hidden"}`}
      >
        {entry.images.map((src, i) => (
          <img
            key={src}
            src={src}
            alt={`${entry.who}의 ${entry.month}월 회고 사진${total > 1 ? ` ${i + 1}` : ""}`}
            decoding="async"
            className="aspect-video w-full shrink-0 snap-center object-cover"
          />
        ))}
      </div>
      {total > 1 && (
        <div aria-hidden="true" className="flex justify-center gap-1.5">
          {entry.images.map((src, i) => (
            <span
              key={src}
              className={`h-1.5 rounded-full ${i === page ? "w-[18px] bg-paper-ink" : "w-1.5 bg-paper-line"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
