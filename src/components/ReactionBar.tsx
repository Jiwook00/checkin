import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { ReactionGroup } from "../types";
import { DEFAULT_REACTION_EMOJIS } from "../types";
import { useDemoGuard } from "../hooks/useDemoGuard";

const EmojiPickerPopover = lazy(() => import("./EmojiPickerPopover"));

interface ReactionBarProps {
  groups: ReactionGroup[];
  onToggle: (emoji: string) => void;
  size?: "md" | "sm";
}

export default function ReactionBar({
  groups,
  onToggle,
  size = "md",
}: ReactionBarProps) {
  const guard = useDemoGuard();
  const [pickerOpen, setPickerOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (
        rootRef.current &&
        (e.target === null ||
          (e.target instanceof Node && !rootRef.current.contains(e.target)))
      ) {
        setPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [pickerOpen]);

  const chipH =
    size === "sm" ? "h-[26px] px-2 text-[13px]" : "h-[30px] px-2.5 text-sm";

  const pick = (emoji: string) => {
    onToggle(emoji);
    setPickerOpen(false);
  };

  return (
    <div ref={rootRef} className="relative flex flex-wrap items-center gap-1.5">
      {groups.map((g) => (
        <button
          key={g.emoji}
          type="button"
          onClick={() => {
            if (!guard()) onToggle(g.emoji);
          }}
          title={g.memberNames.join(", ")}
          className={`inline-flex items-center gap-1.5 rounded-paper-pill border font-paper-title leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink ${chipH} ${
            g.mine
              ? "border-paper-ink bg-paper-white font-semibold text-paper-ink"
              : "border-paper-line bg-paper-white text-paper-soft hover:border-paper-soft"
          }`}
        >
          <span>{g.emoji}</span>
          <span className="font-medium tabular-nums">{g.count}</span>
        </button>
      ))}

      <button
        type="button"
        onClick={() => {
          if (!guard()) setPickerOpen((v) => !v);
        }}
        aria-label="반응 추가"
        className={`inline-flex items-center justify-center rounded-paper-pill border border-paper-line bg-paper-white leading-none text-paper-soft transition-colors hover:border-paper-ink hover:text-paper-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink ${chipH}`}
      >
        ＋
      </button>

      {pickerOpen && (
        <div className="absolute left-0 top-full z-20 mt-2 flex w-[300px] flex-col gap-2">
          {/* 자주 쓰는 (원탭) */}
          <div className="rounded-paper-field border border-paper-line bg-paper-white p-2 shadow-lg">
            <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-paper-soft">
              자주 쓰는
            </p>
            <div className="flex gap-1">
              {DEFAULT_REACTION_EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => pick(e)}
                  className="h-9 flex-1 rounded-paper-day bg-paper-bg text-xl transition-colors hover:bg-paper-context focus-visible:outline-2 focus-visible:outline-paper-ink"
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          {/* 전체 이모지 (검색) */}
          <Suspense
            fallback={
              <div className="rounded-paper-field border border-paper-line bg-paper-white p-4 text-xs text-paper-soft shadow-lg">
                불러오는 중…
              </div>
            }
          >
            <EmojiPickerPopover onSelect={pick} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
