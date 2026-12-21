import { useState } from "react";
import CheckoutStory from "../components/checkout/CheckoutStory";
import { END_CHAPTERS } from "../components/checkout/chapters";
import { pickChapters } from "../lib/checkout-story";
import type { EndData } from "../lib/checkout-end";
import type { VoteResponse } from "../types";
import {
  SEED_FEW,
  SEED_MANY,
  seedResponse,
  seedVote,
} from "./checkout-end-seed";

// 체크아웃 마지막 네 장(#332: 나의 기록·모임·한 장 요약·1월 시간)의 개발용 미리보기. 가짜 이름·가짜 문장 시드로 본다.
// 장 목록을 만드는 쪽(#329)이 이 장들을 진짜 목록에 붙이면 이 미리보기는 지운다. 운영 빌드에는 마운트되지 않는다 (ADR 0016)
export default function CheckoutEndPreview() {
  const [many, setMany] = useState(true);
  const [owner, setOwner] = useState(true);
  const [responses, setResponses] = useState<VoteResponse[]>([]);
  const seed = many ? SEED_MANY : SEED_FEW;
  const me = seed.me.memberId;
  const data: EndData = {
    ...seed,
    owner,
    vote: seedVote(me, responses, async (hours) => {
      setResponses([seedResponse(me, hours)]);
      return { error: null };
    }),
  };
  const btn =
    "h-11 rounded-paper-pill border border-paper-line bg-paper-card px-3 text-sm";
  return (
    <>
      <CheckoutStory
        key={`${many}${owner}`}
        chapters={pickChapters(END_CHAPTERS, data)}
        data={data}
      />
      <div className="fixed bottom-2 left-2 flex gap-1">
        <button
          type="button"
          onClick={() => setMany((v) => !v)}
          className={btn}
        >
          {many ? "적게 쓴 사람으로" : "많이 쓴 사람으로"}
        </button>
        <button
          type="button"
          onClick={() => setOwner((v) => !v)}
          className={btn}
        >
          {owner ? "남의 체크아웃으로" : "내 체크아웃으로"}
        </button>
      </div>
    </>
  );
}
