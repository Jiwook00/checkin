import type { CssVars } from "../../record/cssVars";
import {
  RECORD_EXPLAIN,
  recordCards,
  type EndData,
  type RecordCard,
} from "../../../lib/checkout-end";
import type { SceneProps } from "../../../lib/checkout-story";
import "./end.css";

const rise = (ms: number, from = "10px"): CssVars => ({
  "--d": `${ms}ms`,
  "--from": from,
});

function Pairs({ card, big }: { card: RecordCard; big: boolean }) {
  return (
    <>
      {card.pairs.map((p, i) => (
        <div
          key={p.name}
          className={
            i > 0 ? "mt-3 border-t border-dashed border-current/40 pt-3" : ""
          }
        >
          <b
            className={`block font-paper-display leading-tight break-keep ${big ? "text-[28px]" : "text-[17px]"}`}
          >
            {p.name}
          </b>
          <small
            className={`mt-1 block leading-snug opacity-75 break-keep ${big ? "text-[15px]" : "text-[13px]"}`}
          >
            {p.reason}
          </small>
          {p.sharedWith.length > 0 && (
            <small className="mt-1 block text-xs opacity-60">
              {p.sharedWith.join("·")}와 같이 받았어요
            </small>
          )}
        </div>
      ))}
    </>
  );
}

/** 나의 기록: 내 것을 맨 위 넓은 칸에, 나머지 일곱 명을 2열로 */
export default function RecordChapter({ data }: SceneProps<EndData>) {
  const cards = recordCards(data.records, data.me.memberId);
  return (
    <div>
      <p
        className="rv text-sm leading-relaxed text-paper-soft break-keep"
        style={rise(0, "8px")}
      >
        {RECORD_EXPLAIN}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {cards.map((card, k) => (
          <div
            key={card.memberId}
            className={`rv ${card.mine ? "col-span-2" : ""}`}
            style={rise(200 + k * 110)}
          >
            <div
              data-record={card.mine ? "mine" : "other"}
              className={`h-full rounded-paper-card p-4 ${card.mine ? "end-me" : "border border-paper-line bg-paper-card text-paper-ink"}`}
              style={
                card.mine
                  ? ({
                      "--on": `${200 + cards.length * 110 + 200}ms`,
                    } as CssVars)
                  : undefined
              }
            >
              <span className="mb-2 block text-xs font-bold opacity-60">
                {card.who}
                {card.mine && data.owner ? " · 나" : ""}
                {card.pairs.length > 1 ? " · 둘" : ""}
              </span>
              <Pairs card={card} big={card.mine} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
