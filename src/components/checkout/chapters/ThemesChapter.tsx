import type { SceneProps } from "../../../lib/checkout-story";
import { themeRows } from "../../../lib/checkout-person-chapters";
import type { CssVars } from "../../record/cssVars";
import type { PersonData } from "./person-data";
import "./chapters.css";

export default function ThemesScene({ data }: SceneProps<PersonData>) {
  const rows = themeRows(data.person.themes);
  return (
    <ul className="space-y-5">
      {rows.map((r, i) => (
        <li
          key={r.title}
          className="rv"
          style={{ "--d": `${i * 240}ms`, "--from": "8px" } as CssVars}
        >
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="min-w-0 text-xl leading-snug font-black break-keep">
              {r.title}
            </h3>
            <span className="shrink-0 text-sm font-bold text-paper-soft">
              {r.label}
            </span>
          </div>
          {r.quote ? (
            <p className="mt-1.5 border-l-2 border-paper-line pl-3 text-[15px] leading-relaxed break-keep [overflow-wrap:anywhere] text-paper-soft">
              {r.quote.text}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
