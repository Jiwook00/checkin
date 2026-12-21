// 체크아웃 "자주 쓴 말"의 합격 기준 (docs/acceptance.md V80, #328)
import { describe, expect, it } from "vitest";
import { frequentWords, wordSentences } from "./year-review-words";

describe("자주 쓴 말", () => {
  it("V80 조사를 떼고 같은 말로 세며, 같은 글 안에서 나온 횟수도 모두 센다", () => {
    const words = frequentWords([
      "커피를 내렸다. 커피는 좋다. 아침 커피 한 잔.",
      "오늘도 커피에 빠졌다. 키보드를 샀다. 키보드가 좋다.",
    ]);
    expect(words[0]).toEqual({ word: "커피", count: 4 });
    expect(words).toContainEqual({ word: "키보드", count: 2 });
  });

  it("V80 의미 없는 말(것·수·생각·했다·있다 등)은 세지 않는다", () => {
    const words = frequentWords([
      "그것은 생각보다 좋았다. 것을 했다. 할 수 있다. 수가 없다. 생각을 했다. 정말 정말 너무 너무",
      "생각이 많다. 것이 있다. 했다 했다 있다 있다.",
    ]).map((w) => w.word);
    for (const w of ["것", "수", "생각", "했다", "있다", "정말", "너무"])
      expect(words).not.toContain(w);
  });

  it("V80 상위 3개만, 2번 미만인 말은 없다 (모두 1번이면 빈 목록)", () => {
    const words = frequentWords([
      "게임 게임 게임 게임 맥주 맥주 맥주 운동 운동 커피 커피 바다",
    ]);
    expect(words.map((w) => w.word)).toEqual(["게임", "맥주", "운동"]);
    expect(frequentWords(["게임 맥주 운동 바다"])).toEqual([]);
  });

  it("V80 영어 낱말은 대소문자를 합쳐 세고 많이 쓴 모양으로 보인다", () => {
    const words = frequentWords([
      "AI를 썼다. AI가 고쳤다. ai 덕분",
      "Claude와 Claude",
    ]);
    expect(words[0]).toEqual({ word: "AI", count: 3 });
    expect(words).toContainEqual({ word: "Claude", count: 2 });
  });

  it("V80 낱말이 든 문장을 7개까지, 낱말마다 돌아가며 고르고 밑줄 칠 글자를 같이 담는다", () => {
    const texts = [1, 2, 3, 4].map((month) => ({
      month,
      retroId: `r${month}`,
      text: `${month}월에도 커피를 마셨다. 게임은 ${month}시간 했다.\n맥주가 맛있었다.`,
    }));
    const sentences = wordSentences(texts, ["커피", "게임", "맥주"]);
    expect(sentences).toHaveLength(7);
    expect(sentences.slice(0, 3).map((s) => s.word)).toEqual([
      "커피",
      "게임",
      "맥주",
    ]);
    expect(sentences[0]).toEqual({
      month: 1,
      retroId: "r1",
      text: "1월에도 커피를 마셨다.",
      word: "커피",
      mark: "커피",
    });
    for (const s of sentences) expect(s.text).toContain(s.mark);
  });
});
