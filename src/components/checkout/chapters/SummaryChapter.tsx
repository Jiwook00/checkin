import { useState, type ReactNode } from "react";
import EmotionBlob from "../../EmotionBlob";
import type { CssVars } from "../../record/cssVars";
import { getArticleAvatar } from "../../../lib/avatar";
import {
  ownMonthFaces,
  summaryRows,
  type EndData,
} from "../../../lib/checkout-end";
import type { SceneProps } from "../../../lib/checkout-story";
import { saveSummaryImage } from "../../../lib/checkout-summary-image";
import "./end.css";

// 줄마다 흩어진 자리. 매번 같아야 하니 고정 값이다
const SCATTER: readonly (readonly [string, string, string])[] = [
  ["-48px", "-60px", "-4deg"],
  ["56px", "-40px", "3deg"],
  ["-40px", "50px", "-3deg"],
  ["52px", "62px", "5deg"],
  ["-56px", "-30px", "2deg"],
  ["44px", "40px", "-5deg"],
] as const;

/** 한 장 요약: 공유 이미지가 되는 한 장. 다른 사람 이름은 넣지 않는다 */
export default function SummaryChapter({ data }: SceneProps<EndData>) {
  const { me, group, owner } = data;
  const rows = summaryRows(me);
  const faces = ownMonthFaces(group, me.memberId);
  const [notice, setNotice] = useState("");

  let i = 0;
  const row = (label: string, children: ReactNode) => {
    const [sx, sy, sr] = SCATTER[i % SCATTER.length] ?? ["0px", "0px", "0deg"];
    const d = 250 + i++ * 120;
    return (
      <div
        key={label}
        className="rv end-gather grid grid-cols-[72px_1fr] gap-3 border-t border-dashed border-paper-line py-3"
        style={
          { "--d": `${d}ms`, "--sx": sx, "--sy": sy, "--sr": sr } as CssVars
        }
      >
        <span className="pt-0.5 text-xs font-bold text-paper-soft">
          {label}
        </span>
        <div className="min-w-0 text-[15px] leading-snug break-keep">
          {children}
        </div>
      </div>
    );
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href.replace(/#.*$/, ""));
      setNotice("링크를 복사했어요");
    } catch {
      setNotice("복사하지 못했어요");
    }
  };
  const save = async () => {
    setNotice(
      (await saveSummaryImage(me.who, rows)) ? "" : "이미지를 만들지 못했어요",
    );
  };
  const n = rows.numbers;

  return (
    <div>
      <div className="rounded-paper-card border border-paper-line bg-paper-card px-4 pb-1 pt-4">
        <div
          className="rv mb-3 flex items-baseline justify-between"
          style={{ "--d": "0ms" } as CssVars}
        >
          <b className="font-paper-display text-xl">2026 체크아웃</b>
          <span className="text-sm text-paper-soft">{me.who}</span>
        </div>
        {row(
          "숫자",
          <>
            <p>
              <b className="font-paper-display text-[22px]">{n.posts}</b>편 ·{" "}
              <b className="font-paper-display text-[22px]">
                {n.chars.toLocaleString("ko-KR")}
              </b>
              자
            </p>
            <p className="mt-0.5 text-[13px] text-paper-soft">
              {n.meetings}번 모임 중 {n.monthsWritten}번
            </p>
            <div className="mt-2 grid grid-cols-11 gap-0.5">
              {faces.map((f, m) => (
                <span
                  key={m}
                  data-cell={m + 1}
                  className={`flex aspect-square items-center justify-center rounded-full ${f ? "" : "border border-dashed border-paper-line"}`}
                >
                  {f && (
                    <EmotionBlob
                      avatar={getArticleAvatar(f.avatar)}
                      size={22}
                    />
                  )}
                </span>
              ))}
            </div>
          </>,
        )}
        {rows.words && row("자주 쓴 말", <>{rows.words}</>)}
        {rows.themes && row("주제", <>{rows.themes}</>)}
        {row(
          "한 줄들",
          <>
            <ul className="space-y-1">
              {rows.lines.map((l) => (
                <li key={l.month}>
                  <em
                    className="mr-1.5 font-bold not-italic"
                    style={{ color: `var(--color-month-${l.month})` }}
                  >
                    {l.month}
                  </em>
                  {l.text}
                </li>
              ))}
            </ul>
          </>,
        )}
        {rows.record &&
          row(owner ? "나의 기록" : `${me.who}의 기록`, <b>{rows.record}</b>)}
      </div>

      {owner && (
        <div
          className="rv mt-4 flex gap-2"
          style={{ "--d": `${250 + i * 120 + 300}ms` } as CssVars}
        >
          <button
            type="button"
            onClick={() => void save()}
            className="h-11 flex-1 rounded-paper-pill bg-paper-ink text-sm font-bold text-paper-white"
          >
            이미지로 저장
          </button>
          <button
            type="button"
            onClick={() => void copy()}
            className="h-11 flex-1 rounded-paper-pill border border-paper-ink text-sm font-bold"
          >
            링크 복사
          </button>
        </div>
      )}
      <p
        role="status"
        className="mt-2 min-h-5 text-center text-xs text-paper-soft"
      >
        {notice}
      </p>
    </div>
  );
}
