import { useState } from "react";
import CheckoutStory from "../components/checkout/CheckoutStory";
import { PERSON_STORY_CHAPTERS } from "../components/checkout/chapters";
import { pickChapters } from "../lib/checkout-story";
import { SEED_HEAVY, SEED_LIGHT } from "./checkoutPersonSeed";

// 체크아웃 자주 쓴 말·주제·한 줄들·이어진 이야기 장(#330)의 개발용 미리보기. 시드는 지어낸 글이다.
// 장 순서 배열이 생기면(#329) PERSON_STORY_CHAPTERS를 거기에 끼우고 이 미리보기는 지운다. 운영 빌드에는 마운트되지 않는다 (ADR 0016)
export default function CheckoutPersonPreview() {
  const [many, setMany] = useState(true);
  const data = many ? SEED_HEAVY : SEED_LIGHT;
  return (
    <>
      <CheckoutStory
        key={String(many)}
        chapters={pickChapters(PERSON_STORY_CHAPTERS, data)}
        data={data}
      />
      <button
        type="button"
        onClick={() => setMany((v) => !v)}
        className="fixed bottom-2 left-2 h-11 rounded-paper-pill border border-paper-line bg-paper-card px-4 text-sm"
      >
        {many ? "적게 쓴 사람으로" : "많이 쓴 사람으로"}
      </button>
    </>
  );
}
