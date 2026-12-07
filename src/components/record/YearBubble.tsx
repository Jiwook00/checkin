import { useLayoutEffect, useRef } from "react";
import EmotionBlob from "../EmotionBlob";
import { getArticleAvatar } from "../../lib/avatar";
import type { Retrospective } from "../../types";

interface YearBubbleProps {
  articles: Retrospective[];
  label: string;
}

const EDGE = 8;

// 컴퓨터(마우스): 모임 날 위로 뜨고 얼굴이 하나씩 튀어나온다. 화면 밖으로 나가지 않게 옆으로 민다.
export default function YearBubble({ articles, label }: YearBubbleProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const bubble = ref.current;
    const rect = bubble?.getBoundingClientRect();
    if (!bubble || !rect) return;
    const shift =
      rect.left < EDGE
        ? EDGE - rect.left
        : Math.min(0, window.innerWidth - EDGE - rect.right);
    bubble.style.transform = `translateX(calc(-50% + ${shift}px))`;
    bubble.style.setProperty("--shift", `${shift}px`);
    bubble.dataset.side = rect.top < EDGE ? "below" : "above";
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-testid="year-bubble"
      data-side="above"
      className="group/bubble pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-20 grid w-max -translate-x-1/2 justify-items-center gap-0.5 rounded-[14px] bg-paper-white px-2 pt-1.5 pb-[5px] whitespace-nowrap shadow-[0_10px_28px_-12px_#0000007a,0_0_0_1px_#00000010] motion-safe:animate-[record-bubble-in_160ms_ease-out] data-[side=below]:top-[calc(100%+8px)] data-[side=below]:bottom-auto"
    >
      <span className="flex">
        {articles.map((article, index) => (
          <span
            key={article.id}
            data-testid="year-bubble-face"
            style={{ animationDelay: `${index * 45}ms` }}
            className="-ml-[5px] first:ml-0 motion-safe:animate-[record-year-hop_420ms_ease-out_both]"
          >
            <EmotionBlob
              avatar={getArticleAvatar(article.avatar)}
              size={26}
              className="block size-[26px]"
            />
          </span>
        ))}
      </span>
      <small className="font-paper-title text-[11px] leading-tight text-paper-soft">
        {label}
      </small>
      <span
        className="absolute -bottom-1.5 size-0 border-[6px] border-transparent border-b-0 border-t-paper-white group-data-[side=below]/bubble:top-[-6px] group-data-[side=below]/bubble:bottom-auto group-data-[side=below]/bubble:border-t-0 group-data-[side=below]/bubble:border-b-paper-white group-data-[side=below]/bubble:border-b-[6px]"
        style={{ left: "calc(50% - 6px - var(--shift, 0px))" }}
      />
    </span>
  );
}
