import type { SceneProps } from "../../../lib/checkout-story";
import { themeRows } from "../../../lib/checkout-person-chapters";
import type { CssVars } from "../../record/cssVars";
import type { PersonData } from "./person-data";
import "./chapters.css";

const at = (ms: number, from?: string): CssVars => ({
  "--d": `${ms}ms`,
  ...(from ? { "--from": from } : {}),
});

/** 주제마다 이름이 옆에서 들어오고, 이어서 개월 수, 한 줄 인용이 차례로 나타난다 (시안 C) */
export default function ThemesScene({ data }: SceneProps<PersonData>) {
  const rows = themeRows(data.person.themes);
  return (
    <ul className="space-y-5">
      {rows.map((r, i) => (
        <li key={r.title}>
          <div className="flex items-baseline justify-between gap-3">
            <h3
              className="rv sx min-w-0 text-xl leading-snug font-black break-keep"
              style={at(i * 240, "-12px")}
            >
              {r.title}
            </h3>
            <span
              className="rv shrink-0 text-sm font-bold text-paper-soft"
              style={at(i * 240 + 100)}
            >
              {r.label}
            </span>
          </div>
          {r.quote ? (
            <p
              className="rv mt-1.5 border-l-2 border-paper-line pl-3 text-[15px] leading-relaxed break-keep [overflow-wrap:anywhere] text-paper-soft"
              style={at(i * 240 + 200)}
            >
              {r.quote.text}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
