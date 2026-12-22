import type { CssVars } from "../../record/cssVars";
import type { EndData } from "../../../lib/checkout-end";
import type { SceneProps } from "../../../lib/checkout-story";
import VoteTimePicker from "../../vote/VoteTimePicker";
import "./end.css";

const rise = (ms: number, from = "8px"): CssVars => ({
  "--d": `${ms}ms`,
  "--from": from,
});

/** 1월 시간: 날짜는 정해졌고 시간만 고른다. 내 체크아웃에만 있다 (`hasJanuary`) */
export default function JanuaryChapter({ data }: SceneProps<EndData>) {
  const v = data.vote;
  if (!v) return null;
  return (
    <div>
      <p className="rv text-sm font-bold text-paper-soft" style={rise(0)}>
        다음 장
      </p>
      <h2
        className="rv mt-1 font-paper-display text-[28px] leading-tight"
        style={rise(200)}
      >
        2027년 1월, 다시 체크인
      </h2>
      <p
        className="rv mt-2 text-sm leading-relaxed text-paper-soft break-keep"
        style={rise(500)}
      >
        1월은 오프라인 회고예요. 서울 어딘가에서 만나고, 끝나고 회식.
      </p>
      <div className="rv mt-5" style={rise(900, "24px")}>
        <VoteTimePicker
          key={v.poll.id}
          poll={v.poll}
          date={v.date}
          memberId={v.memberId}
          memberIds={v.memberIds}
          members={v.members}
          responses={v.responses}
          onSend={v.onSend}
        />
      </div>
    </div>
  );
}
