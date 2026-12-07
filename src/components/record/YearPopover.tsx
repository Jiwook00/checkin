import { useEffect, useLayoutEffect, useRef } from "react";
import EmotionBlob from "../EmotionBlob";
import { getArticleAvatar } from "../../lib/avatar";
import type { RecordYearMonth } from "../../lib/record";
import type { Retrospective } from "../../types";
import type { CssVars } from "./cssVars";

interface YearPopoverProps {
  item: RecordYearMonth<Retrospective>;
  // 말풍선을 붙일 모임 날 칸을 찾는 기준 요소
  container: HTMLElement | null;
  onClose: () => void;
  onOpenArticle: (articleId: string) => void;
  onOpenMonth: () => void;
}

const EDGE = 8;
const GAP = 12;

// 폰·터치: 눌러서 여는 글 목록 말풍선. 모임 날 칸을 기준으로, 화면 밖으로 넘치지 않게 자리를 잡는다.
export default function YearPopover({
  item,
  container,
  onClose,
  onOpenArticle,
  onOpenMonth,
}: YearPopoverProps) {
  const { month, articles, meeting } = item;
  const ref = useRef<HTMLDivElement>(null);
  const monthNumber = Number(month.slice(5));
  const reviewMonth = monthNumber === 1 ? 12 : monthNumber - 1;
  const representative = meeting.representativeDate;

  useLayoutEffect(() => {
    const popover = ref.current;
    const cell = container?.querySelector<HTMLElement>(
      `[data-month="${month}"]`,
    );
    const anchor =
      cell?.querySelector<HTMLElement>("[data-meeting-day]") ?? cell;
    if (!popover || !container || !anchor) return;
    const place = () => {
      const base = container.getBoundingClientRect();
      const at = anchor.getBoundingClientRect();
      const width = Math.min(300, window.innerWidth - EDGE * 2);
      popover.style.width = `${width}px`;
      const center = at.left + at.width / 2;
      const left = Math.max(
        EDGE,
        Math.min(center - width / 2, window.innerWidth - EDGE - width),
      );
      const height = popover.offsetHeight;
      const above =
        at.bottom + GAP + height > window.innerHeight &&
        at.top - GAP - height > 0;
      popover.style.left = `${left - base.left}px`;
      popover.style.top = `${(above ? at.top - GAP - height : at.bottom + GAP) - base.top}px`;
      popover.dataset.side = above ? "b" : "t";
      popover.style.setProperty("--ax", `${center - left}px`);
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [container, month]);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onClose();
      container
        ?.querySelector<HTMLElement>(`[data-year-cover="${month}"]`)
        ?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      // 달 칸을 누르는 것은 그 칸의 토글이 맡는다
      if (
        event.target instanceof Element &&
        event.target.closest("[data-year-popover], [data-year-cover]")
      )
        return;
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [container, month, onClose]);

  return (
    <div
      ref={ref}
      role="dialog"
      tabIndex={-1}
      aria-label={`${monthNumber}월 모임 글 목록`}
      data-year-popover=""
      style={
        {
          "--mc": `var(--color-month-${monthNumber})`,
          "--on": `var(--color-month-${monthNumber}-ink)`,
        } as CssVars
      }
      className="absolute z-30 grid gap-1.5 rounded-[18px] bg-paper-white px-3 pt-3.5 pb-3 shadow-[0_22px_48px_-18px_#00000080,0_0_0_1px_#00000012] outline-none motion-safe:animate-[record-bubble-in_200ms_ease-out]"
    >
      <span
        aria-hidden="true"
        className="absolute -top-[7px] size-4 rotate-45 bg-paper-white shadow-[-1px_-1px_0_#00000012] [[data-side=b]>&]:top-auto [[data-side=b]>&]:-bottom-[7px] [[data-side=b]>&]:shadow-[1px_1px_0_#00000012]"
        style={{ left: "calc(var(--ax) - 8px)" }}
      />
      <p className="mx-1.5 flex items-baseline justify-between gap-2">
        <b className="font-paper-title text-base font-normal text-(--mc)">
          {reviewMonth}월 회고
        </b>
        <span className="text-xs text-paper-soft">
          {representative
            ? `${monthNumber}.${representative.slice(8)}${meeting.source === "estimated" ? " 무렵" : ""} · `
            : ""}
          {articles.length}편
        </span>
      </p>
      {articles.length === 0 ? (
        <p className="mx-1.5 py-1 text-sm text-paper-soft">
          올라온 글이 없어요.
        </p>
      ) : (
        <ul className="grid">
          {articles.map((article) => (
            <li key={article.id}>
              <button
                type="button"
                onClick={() => onOpenArticle(article.id)}
                style={
                  {
                    "--fc": `var(--color-emo-${getArticleAvatar(article.avatar).color})`,
                  } as CssVars
                }
                className="grid min-h-[34px] w-full grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-[7px] rounded-lg px-1.5 py-[5px] text-left hover:bg-[color-mix(in_srgb,var(--fc)_26%,transparent)]"
              >
                <EmotionBlob
                  avatar={getArticleAvatar(article.avatar)}
                  size={22}
                  className="block size-[22px]"
                />
                <span className="truncate font-paper-title text-sm leading-tight">
                  {article.title}
                </span>
                <span className="text-xs whitespace-nowrap text-paper-soft">
                  {article.checkin_members?.nickname ?? "알 수 없음"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={onOpenMonth}
        className="mx-1.5 mt-1 min-h-8 self-start rounded-paper-pill bg-(--mc) px-3 pt-1.5 pb-[5px] font-paper-title text-sm text-(--on)"
      >
        {monthNumber}월 화면으로 →
      </button>
    </div>
  );
}
