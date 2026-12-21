// V130~V136 체크아웃 마지막 네 장: 나의 기록·모임·한 장 요약·1월 시간 (docs/acceptance.md, #332)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { END_CHAPTERS } from "../components/checkout/chapters";
import { pickChapters, SUMMARY_ID } from "./checkout-story";
import {
  RECORD_EXPLAIN,
  ownMonthFaces,
  recordCards,
  summaryLines,
} from "./checkout-end";
import {
  SEED_FEW,
  SEED_MANY,
  SEED_NAMES,
  seedResponse,
  seedVote,
} from "../dev/checkout-end-seed";

const html = (
  id: string,
  data = SEED_MANY,
  phase: "play" | "done" = "done",
) => {
  const def = END_CHAPTERS.find((c) => c.id === id)!;
  return renderToStaticMarkup(<def.Scene data={data} phase={phase} />);
};

describe("V130 나의 기록 카드", () => {
  it("내 것이 맨 앞이고 나머지 일곱 명이 이어진다", () => {
    const cards = recordCards(SEED_MANY.records, SEED_MANY.me.memberId);
    expect(cards).toHaveLength(8);
    expect(cards[0]?.mine).toBe(true);
    expect(cards.slice(1).every((c) => !c.mine)).toBe(true);
  });

  it("설명 문장이 있고 '올해의 상' 표현은 없다", () => {
    const out = html("record");
    expect(out).toContain(RECORD_EXPLAIN);
    expect(out).not.toContain("올해의 상");
  });

  it("내 카드는 넓은 칸, 나머지는 2열 격자다", () => {
    const out = html("record");
    expect(out).toContain('data-record="mine"');
    expect(out.match(/data-record="other"/g)).toHaveLength(7);
  });
});

describe("V131 기록을 둘 받은 사람", () => {
  it("카드 하나에 이름·이유 두 쌍이 쌓이고 사이를 점선으로 나눈다", () => {
    const [mine] = recordCards(SEED_FEW.records, SEED_FEW.me.memberId);
    expect(mine?.pairs).toHaveLength(2);
    const out = html("record", SEED_FEW);
    expect(out.match(/data-record="mine"/g)).toHaveLength(1);
    expect(out).toContain("border-dashed");
  });
});

describe("V132 같이 받은 기록", () => {
  it("같은 기록을 받은 다른 사람 이름으로 '○○와 같이 받았어요'를 보인다", () => {
    const card = recordCards(SEED_MANY.records, SEED_MANY.me.memberId)[0];
    expect(card?.pairs[0]?.sharedWith).toEqual([SEED_NAMES[1]]);
    expect(html("record")).toContain(`${SEED_NAMES[1]}와 같이 받았어요`);
  });

  it("혼자 받은 기록에는 문구가 없다", () => {
    const cards = recordCards(SEED_MANY.records, SEED_MANY.me.memberId);
    expect(cards[2]?.pairs.every((p) => p.sharedWith.length === 0)).toBe(true);
  });
});

describe("V133 모임", () => {
  it("모임 수·글 수·사람 수와 11개 달 칸이 있다", () => {
    const g = SEED_MANY.group;
    const out = html("group");
    for (const n of [g.meetings, g.posts, g.members])
      expect(out).toContain(`>${n}<`);
    expect(out.match(/data-month="/g)).toHaveLength(11);
  });

  it("글마다 얼굴이 있고 내 글만 테두리가 있다", () => {
    const g = SEED_MANY.group;
    const mine = g.months
      .flat()
      .filter((p) => p.memberId === SEED_MANY.me.memberId);
    const out = html("group");
    expect(out.match(/data-post="mine"/g)).toHaveLength(mine.length);
    expect(out.match(/data-post="/g)).toHaveLength(g.posts);
  });

  it("얼굴이 없는 달의 글은 회색 기본 얼굴이다", () => {
    expect(html("group")).toContain("var(--color-emo-gray)");
  });

  it("주인의 글이 없는 달 칸은 비어 있다", () => {
    const { group, me } = SEED_FEW;
    const faces = ownMonthFaces(group, me.memberId);
    expect(faces).toHaveLength(11);
    faces.forEach((f, i) =>
      expect(f !== null).toBe(
        group.months[i]?.some((p) => p.memberId === me.memberId),
      ),
    );
  });
});

describe("V134 한 장 요약", () => {
  it("숫자·11칸·자주 쓴 말·주제·한 줄·나의 기록이 있다", () => {
    const out = html(SUMMARY_ID);
    expect(out).toContain("그래도 · 천천히 · 다시");
    expect(out).toContain("이사와 새집 · 아침 루틴");
    expect(out.match(/data-cell="/g)).toHaveLength(11);
    expect(out).toContain("빈칸 없는 달력");
    expect(out).toContain("1월에 쓴 한 줄");
  });

  it("다른 사람 이름이 하나도 나오지 않는다", () => {
    const out = html(SUMMARY_ID, SEED_MANY);
    for (const n of SEED_NAMES.filter((n) => n !== SEED_MANY.me.who))
      expect(out).not.toContain(n);
  });

  it("'이미지로 저장'과 '링크 복사' 버튼이 있다", () => {
    const out = html(SUMMARY_ID);
    expect(out).toContain("이미지로 저장");
    expect(out).toContain("링크 복사");
  });

  it("자주 쓴 말·주제가 없는 사람은 그 줄이 빠진다", () => {
    const out = html(SUMMARY_ID, SEED_FEW);
    expect(out).not.toContain("자주 쓴 말");
    expect(out).not.toContain("주제");
  });

  it("한 줄은 많아도 셋이다", () => {
    expect(summaryLines([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toEqual([1, 5, 10]);
    expect(summaryLines([1, 2])).toEqual([1, 2]);
  });
});

describe("V135 1월 시간 장", () => {
  const vote = seedVote(
    SEED_MANY.me.memberId,
    [seedResponse(SEED_MANY.me.memberId, [12])],
    async () => ({ error: null }),
  );
  const ids = (data: typeof SEED_MANY) =>
    pickChapters(END_CHAPTERS, data).map((c) => c.id);

  it("투표가 있는 내 체크아웃에는 마지막 장으로 있다", () => {
    expect(ids({ ...SEED_MANY, vote }).at(-1)).toBe("january");
  });

  it("남의 체크아웃에는 없다", () => {
    expect(ids({ ...SEED_MANY, vote, owner: false })).not.toContain("january");
  });

  it("열린 투표가 없으면 없다", () => {
    expect(ids(SEED_MANY)).not.toContain("january");
  });

  it("시간 고르기 부품이 장 안에 들어 있다", () => {
    const def = END_CHAPTERS.find((c) => c.id === "january")!;
    const out = renderToStaticMarkup(
      <def.Scene data={{ ...SEED_MANY, vote }} phase="done" />,
    );
    expect(out).toContain("data-hour");
    expect(out).toContain("1월 16일");
  });
});

describe("V136 장 순서", () => {
  it("나의 기록 → 모임 → 한 장 요약 → 1월 시간", () => {
    expect(END_CHAPTERS.map((c) => c.id)).toEqual([
      "record",
      "group",
      SUMMARY_ID,
      "january",
    ]);
  });
});
