import type { SceneProps } from "../../../lib/checkout-story";
import { getCheckoutFace } from "../../../lib/checkout-cover";
import { foldLines, monthLabel } from "../../../lib/checkout-person-chapters";
import EmotionBlob from "../../EmotionBlob";
import type { CssVars } from "../../record/cssVars";
import type { PersonData } from "./person-data";
import "./chapters.css";

/** 시안: 글자마다 30ms(6줄을 넘으면 22ms)로 써지고, 줄 사이는 160ms. 장 전체가 3.2초를 넘지 않게 간격을 줄인다 */
const LINE_GAP = 160;
const WRITE_MAX_MS = 3200;

/** 줄마다 나타나기 시작할 시각. 빈 달은 160ms, 글 줄은 얼굴 뒤 글자 수만큼 쓴 뒤 160ms */
function lineTimes(rows: ReturnType<typeof foldLines>, step: number) {
  let d = 0;
  return rows.map((r) => {
    const at = d;
    d +=
      r.kind === "line"
        ? 220 + [...r.line.text].length * step + LINE_GAP
        : LINE_GAP;
    return at;
  });
}

export default function LinesScene({ data }: SceneProps<PersonData>) {
  const { person, faces } = data;
  const rows = foldLines(person.lines, person.numbers.meetings);
  const total = rows.reduce(
    (sum, r) => sum + (r.kind === "line" ? [...r.line.text].length : 0),
    0,
  );
  const step = Math.min(rows.length > 6 ? 22 : 30, WRITE_MAX_MS / (total || 1));
  const times = lineTimes(rows, step);
  return (
    <ol>
      {rows.map((r, i) => {
        if (r.kind === "gap") {
          const at = times[i]!;
          return (
            <li
              key={`gap-${r.label}`}
              className="rv flex min-h-11 items-center gap-3 text-paper-soft"
              style={{ "--d": `${at}ms` } as CssVars}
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
        }
        const { line } = r;
        const at = times[i]!;
        const chars = [...line.text];
        return (
          <li
            key={line.month}
            className="flex min-h-11 items-center gap-3 py-1"
          >
            <span
              className="rv flex w-10 shrink-0 items-center justify-end gap-1 text-sm font-bold"
              style={{ "--d": `${at}ms` } as CssVars}
            >
              <i
                aria-hidden="true"
                className="size-2 rounded-[2px]"
                style={{ background: `var(--color-month-${line.month})` }}
              />
              {monthLabel(line.month)}
            </span>
            <span
              className="rv pop size-7 shrink-0"
              style={{ "--d": `${at + 80}ms` } as CssVars}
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
            <span className="min-w-0 text-[15px] leading-snug break-keep [overflow-wrap:anywhere]">
              {chars.map((c, k) =>
                c === " " ? (
                  c
                ) : (
                  <span
                    key={k}
                    className="ch"
                    style={{ "--d": `${at + 220 + k * step}ms` } as CssVars}
                  >
                    {c}
                  </span>
                ),
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
