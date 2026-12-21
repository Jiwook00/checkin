import { CHECKOUT_CHAPTERS } from "../components/checkout/checkout-chapters";
import { checkoutFixture } from "./checkout-story-fixtures";
import { useState } from "react";
import type { CssVars } from "../components/record/cssVars";
import CheckoutStory from "../components/checkout/CheckoutStory";
import {
  SUMMARY_ID,
  pickChapters,
  type ChapterDef,
  type SceneProps,
} from "../lib/checkout-story";

// 체크아웃 장 틀(#327)의 개발용 미리보기. 제목만 있는 빈 장으로 넘기기·건너뛰기·진행 막대를 확인한다.
// 장 이슈(#329~#332)가 진짜 장을 `CHAPTERS`에 끼워 넣으면 이 빈 장은 지운다. 운영 빌드에는 마운트되지 않는다 (ADR 0016)
type Demo = { withWords: boolean };

const delay: CssVars = { "--d": "200ms" };

const Blank = ({ phase }: SceneProps<Demo>) => (
  <p className="rv text-2xl font-black" style={delay} data-phase={phase}>
    빈 장
  </p>
);

const blank = (
  id: string,
  title: string,
  has: ChapterDef<Demo>["has"] = () => true,
): ChapterDef<Demo> => ({ id, title, has, duration: 900, Scene: Blank });

const CHAPTERS: ChapterDef<Demo>[] = [
  { ...blank("cover", "표지"), bare: true },
  blank("first", "첫 문장"),
  blank("words", "자주 쓴 말", (d) => d.withWords),
  blank("topics", "많이 쓴 주제"),
  blank(SUMMARY_ID, "한 장 요약"),
];

export default function CheckoutStoryPreview() {
  const params = new URLSearchParams(location.search);
  if (params.has("shell")) return <ShellPreview />;
  const data = checkoutFixture(params.get("profile"));
  return (
    <CheckoutStory
      chapters={pickChapters(CHECKOUT_CHAPTERS, data)}
      data={data}
    />
  );
}

function ShellPreview() {
  const [withWords, setWithWords] = useState(true);
  const data = { withWords };
  return (
    <>
      <CheckoutStory
        key={String(withWords)}
        chapters={pickChapters(CHAPTERS, data)}
        data={data}
      />
      <button
        type="button"
        onClick={() => setWithWords((v) => !v)}
        className="fixed bottom-2 left-2 h-11 rounded-paper-pill border border-paper-line bg-paper-card px-4 text-sm"
      >
        자주 쓴 말 장 {withWords ? "빼기" : "넣기"}
      </button>
    </>
  );
}
