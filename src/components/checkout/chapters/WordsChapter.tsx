import { useLayoutEffect, useRef } from "react";
import type { SceneProps } from "../../../lib/checkout-story";
import {
  WORD_SENTENCES_SHOWN,
  monthLabel,
  underlineParts,
} from "../../../lib/checkout-person-chapters";
import type { CssVars } from "../../record/cssVars";
import type { PersonData } from "./person-data";
import "./chapters.css";

const MARK_AT = 500;
const MARK_STEP = 180;
const monthColor = (m: number) => `var(--color-month-${m})`;

export default function WordsScene({ data }: SceneProps<PersonData>) {
  const words = data.person.words!;
  const list = words.list.slice(0, 3);
  const sentences = words.sentences.slice(0, WORD_SENTENCES_SHOWN);
  const root = useRef<HTMLDivElement>(null);

  // 낱말마다 처음 밑칠이 깔리는 곳을 찾아, 위의 낱말이 거기서 떠오르게 시작 위치를 정한다 (FLIP)
  const firstMark = sentences.map((s, i) => ({ i, word: s.word }));
  const firstIndexOf = (word: string) =>
    firstMark.find((m) => m.word === word)?.i ?? 0;
  const flyDelay = (word: string, n: number) =>
    MARK_AT + firstIndexOf(word) * MARK_STEP + 380 + n * 120;

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    el.querySelectorAll<HTMLElement>("[data-fly]").forEach((fly) => {
      const word = fly.dataset.fly!;
      const src = el.querySelector<HTMLElement>(
        `[data-sent="${firstIndexOf(word)}"] .hl`,
      );
      if (!src) return;
      const a = src.getBoundingClientRect();
      const b = fly.getBoundingClientRect();
      if (!b.height) return;
      fly.style.setProperty("--fx", `${a.left - b.left}px`);
      fly.style.setProperty("--fy", `${a.top - b.top}px`);
      fly.style.setProperty("--fs", String(a.height / b.height));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={root}>
      <ul className="mb-8 grid grid-cols-3 gap-3">
        {list.map((w, n) => (
          <li key={w.word} className="min-w-0">
            <b
              data-fly={w.word}
              className="fly block text-[26px] leading-tight font-black break-keep"
              style={{ "--d": `${flyDelay(w.word, n)}ms` } as CssVars}
            >
              {w.word}
            </b>
            <span
              className="rv mt-1 block text-[15px] font-bold text-paper-soft"
              style={{ "--d": `${flyDelay(w.word, n) + 450}ms` } as CssVars}
            >
              {w.count}번
            </span>
          </li>
        ))}
      </ul>
      <p className="rv mb-3 text-[13px] font-bold text-paper-soft">
        {data.owner === false
          ? `${data.person.who}의 글 속에서`
          : "내 글 속에서"}
      </p>
      <ul className="space-y-3">
        {sentences.map((s, i) => {
          const p = underlineParts(s.text, s.mark);
          return (
            <li
              key={`${s.retroId}-${i}`}
              data-sent={i}
              className="rv flex gap-3 text-[15px] leading-relaxed"
              style={{ "--d": `${i * 110}ms` } as CssVars}
            >
              <span className="w-8 shrink-0 text-[13px] leading-[1.75] font-bold text-paper-soft">
                {monthLabel(s.month)}
              </span>
              <span className="min-w-0 break-keep [overflow-wrap:anywhere]">
                {p.before}
                {p.mark ? (
                  <span
                    className="hl"
                    style={
                      {
                        "--hc": monthColor(s.month),
                        "--d": `${MARK_AT + i * MARK_STEP}ms`,
                      } as CssVars
                    }
                  >
                    {p.mark}
                  </span>
                ) : null}
                {p.after}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
