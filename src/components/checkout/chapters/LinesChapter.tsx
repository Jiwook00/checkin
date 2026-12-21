import type { SceneProps } from "../../../lib/checkout-story";
import { getCheckoutFace } from "../../../lib/checkout-cover";
import { foldLines, monthLabel } from "../../../lib/checkout-person-chapters";
import EmotionBlob from "../../EmotionBlob";
import type { CssVars } from "../../record/cssVars";
import type { PersonData } from "./person-data";
import "./chapters.css";

const STEP = 200;

export default function LinesScene({ data }: SceneProps<PersonData>) {
  const { person, faces } = data;
  const rows = foldLines(person.lines, person.numbers.meetings);
  return (
    <ol>
      {rows.map((r, i) => {
        const d = i * STEP;
        if (r.kind === "gap")
          return (
            <li
              key={`gap-${r.label}`}
              className="rv flex min-h-11 items-center gap-3 text-paper-soft"
              style={{ "--d": `${d}ms` } as CssVars}
            >
              <span className="w-10 shrink-0 text-right text-sm font-bold">
                {r.label}
              </span>
              <span className="size-7 shrink-0" aria-hidden="true" />
              <span className="text-[15px]">
                {r.blank ? "빈칸" : ""}
                <span className="ml-2 inline-block h-px w-10 bg-paper-line align-middle" />
              </span>
            </li>
          );
        const { line } = r;
        return (
          <li
            key={line.month}
            className="flex min-h-11 items-center gap-3 py-1"
          >
            <span
              className="rv flex w-10 shrink-0 items-center justify-end gap-1 text-sm font-bold"
              style={{ "--d": `${d}ms` } as CssVars}
            >
              <i
                aria-hidden="true"
                className="size-2 rounded-[2px]"
                style={{ background: `var(--color-month-${line.month})` }}
              />
              {monthLabel(line.month)}
            </span>
            <span
              className="rv size-7 shrink-0"
              style={{ "--d": `${d + 60}ms`, "--from": "0px" } as CssVars}
            >
              <EmotionBlob
                avatar={
                  getCheckoutFace({
                    avatar: faces?.[line.month] ?? null,
                  })!
                }
                size={28}
              />
            </span>
            <span
              className="write min-w-0 text-[15px] leading-snug break-keep [overflow-wrap:anywhere]"
              style={{ "--d": `${d + 120}ms` } as CssVars}
            >
              {line.text}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
