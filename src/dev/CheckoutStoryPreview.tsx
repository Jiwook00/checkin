import type { VoteResponse } from "../types";
import { seedResponse, seedVote } from "./checkout-end-seed";
import { CHECKOUT_CHAPTERS } from "../components/checkout/checkout-chapters";
import { checkoutFixture } from "./checkout-story-fixtures";
import { useState } from "react";
import { CONNECTION_CHAPTERS } from "../components/checkout/chapters/connection-chapters";
import type { CheckoutConnectionData } from "../components/checkout/chapters/connection-data";
import { connectionFixtures } from "./checkout-connection-fixtures";
import type { CssVars } from "../components/record/cssVars";
import CheckoutStory from "../components/checkout/CheckoutStory";
import { otherTitle } from "../lib/checkout-members";
import {
  SUMMARY_ID,
  pickChapters,
  type ChapterDef,
  type SceneProps,
} from "../lib/checkout-story";

// 장 틀(#327)과 연결 장(#331)의 경계 조건을 가짜 데이터로 확인한다.
type Demo = CheckoutConnectionData & { withWords: boolean };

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
  ...CONNECTION_CHAPTERS,
  blank(SUMMARY_ID, "한 장 요약"),
];

export default function CheckoutStoryPreview() {
  const params = new URLSearchParams(location.search);
  if (params.has("shell") || params.has("connections")) {
    return <ShellPreview mode={params.get("connections")} />;
  }
  return (
    <FullPreview
      profile={params.get("profile")}
      owner={params.get("viewer") !== "guest"}
    />
  );
}

function FullPreview({
  profile,
  owner,
}: {
  profile: string | null;
  owner: boolean;
}) {
  const [responses, setResponses] = useState<VoteResponse[]>([]);
  const fixture = checkoutFixture(profile);
  const data = {
    ...fixture,
    owner,
    // 남의 것으로 볼 때 로그인한 사람은 다른 시드 멤버다 (#371)
    viewerId: owner ? fixture.memberId : "seed-member-7",
    vote: owner
      ? seedVote(fixture.memberId, responses, async (hours) => {
          setResponses([seedResponse(fixture.memberId, hours)]);
          return { error: null };
        })
      : null,
  };
  return (
    <CheckoutStory
      chapters={pickChapters(CHECKOUT_CHAPTERS, data).map((c) =>
        owner ? c : { ...c, title: otherTitle(c.title, data.person.who) },
      )}
      data={data}
      remember={owner}
    />
  );
}

function ShellPreview({ mode }: { mode: string | null }) {
  const [withWords, setWithWords] = useState(true);
  const fixture =
    mode === "many" || mode === "few" || mode === "single"
      ? connectionFixtures[mode]
      : connectionFixtures.none;
  const data = { withWords, ...fixture };
  return (
    <>
      <CheckoutStory
        key={String(withWords)}
        chapters={pickChapters(CHAPTERS, data)}
        data={data}
      />
      {fixture === connectionFixtures.none && (
        <button
          type="button"
          onClick={() => setWithWords((v) => !v)}
          className="fixed bottom-2 left-2 h-11 rounded-paper-pill border border-paper-line bg-paper-card px-4 text-sm"
        >
          자주 쓴 말 장 {withWords ? "빼기" : "넣기"}
        </button>
      )}
    </>
  );
}
