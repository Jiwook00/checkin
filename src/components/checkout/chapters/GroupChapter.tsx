import EmotionBlob from "../../EmotionBlob";
import type { CssVars } from "../../record/cssVars";
import { getArticleAvatar } from "../../../lib/avatar";
import type { EndData } from "../../../lib/checkout-end";
import type { SceneProps } from "../../../lib/checkout-story";
import "./end.css";

/** 모임: 모임 수·글 수·사람 수, 달마다 글이 얼굴로 쌓인다. 주인의 글은 테두리 */
export default function GroupChapter({ data }: SceneProps<EndData>) {
  const { group, me, owner } = data;
  let k = 0;
  const mineCount = group.months
    .flat()
    .filter((p) => p.memberId === me.memberId).length;
  const stats: [number, string][] = [
    [group.meetings, "번 모임"],
    [group.posts, "편"],
    [group.members, "명"],
  ];
  return (
    <div>
      <div className="rv flex gap-5" style={{ "--d": "0ms" } as CssVars}>
        {stats.map(([n, unit]) => (
          <p key={unit}>
            <b className="font-paper-display text-[34px] leading-none">{n}</b>
            <span className="ml-1 text-sm text-paper-soft">{unit}</span>
          </p>
        ))}
      </div>

      <div className="mt-6 flex items-end gap-px" style={{ minHeight: 232 }}>
        {Array.from({ length: 11 }, (_, i) => (
          <div
            key={i}
            data-month={i + 1}
            className="flex min-w-0 flex-1 flex-col-reverse items-center gap-0.5"
          >
            {(group.months[i] ?? []).map((p, j) => {
              const mine = p.memberId === me.memberId;
              const d = 400 + k++ * 30;
              return (
                <span
                  key={j}
                  data-post={mine ? "mine" : "other"}
                  className={`rv flex size-[27px] items-center justify-center rounded-full border-2 ${mine ? "border-paper-ink" : "border-transparent"}`}
                  style={{ "--d": `${d}ms`, "--from": "-14px" } as CssVars}
                >
                  <EmotionBlob avatar={getArticleAvatar(p.avatar)} size={21} />
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div
        className="mt-2 flex gap-px text-center text-xs text-paper-soft"
        aria-hidden="true"
      >
        {Array.from({ length: 11 }, (_, i) => (
          <span key={i} className="flex-1">
            {i + 1}
          </span>
        ))}
      </div>

      <p
        className="rv mt-5 text-[15px] break-keep"
        style={{ "--d": `${400 + k * 30 + 200}ms` } as CssVars}
      >
        그중 {mineCount}편이 {owner ? "내" : `${me.who}의`} 글.
        <span className="ml-1 text-paper-soft">(테두리 친 얼굴)</span>
      </p>
      <p
        className="rv mt-1 text-xs text-paper-soft break-keep"
        style={{ "--d": `${400 + k * 30 + 300}ms` } as CssVars}
      >
        회색 얼굴은 이달의 얼굴이 생기기 전 글이에요.
      </p>
    </div>
  );
}
