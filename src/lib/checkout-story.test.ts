// 체크아웃 장 틀의 합격 기준 (docs/acceptance.md V66~V72, #327)
import { describe, expect, it } from "vitest";
import {
  chapterHash,
  openingIndex,
  pickChapters,
  skipIndex,
  storyReducer,
  swipeIntent,
  tapZone,
  type ChapterDef,
  type StoryState,
} from "./checkout-story";

const Empty = () => null;
const def = (id: string, has: (d: { n: number }) => boolean = () => true) =>
  ({ id, title: id, has, duration: 1000, Scene: Empty }) as ChapterDef<{
    n: number;
  }>;

const start = (count: number, reduced = false): StoryState => ({
  index: 0,
  phase: reduced ? "done" : "play",
  dir: 0,
  from: null,
  count,
  reduced,
});

describe("V66 탭과 손짓", () => {
  it("오른쪽 2/3 탭은 다음, 왼쪽 1/3 탭은 이전이다", () => {
    expect(tapZone(100, 390)).toBe("prev");
    expect(tapZone(129, 390)).toBe("prev");
    expect(tapZone(130, 390)).toBe("next");
    expect(tapZone(380, 390)).toBe("next");
  });

  it("가장자리 24px 안에서 시작한 가로 손짓은 무시한다", () => {
    expect(swipeIntent({ startX: 10, dx: -120, dy: 0, width: 390 })).toBeNull();
    expect(swipeIntent({ startX: 24, dx: -120, dy: 0, width: 390 })).toBeNull();
    expect(swipeIntent({ startX: 370, dx: 120, dy: 0, width: 390 })).toBeNull();
  });

  it("가운데에서 44px 넘게 가로로 밀면 넘기고, 모자라거나 세로면 넘기지 않는다", () => {
    expect(swipeIntent({ startX: 200, dx: -45, dy: 0, width: 390 })).toBe(
      "next",
    );
    expect(swipeIntent({ startX: 200, dx: 45, dy: 5, width: 390 })).toBe(
      "prev",
    );
    expect(swipeIntent({ startX: 200, dx: -44, dy: 0, width: 390 })).toBeNull();
    expect(
      swipeIntent({ startX: 200, dx: -60, dy: 50, width: 390 }),
    ).toBeNull();
  });
});

describe("V67 장 상태", () => {
  it("움직이는 중 다음은 그 장을 끝 상태로 만들고 넘기지 않으며, 그다음 다음이 넘어간다", () => {
    const a = storyReducer(start(3), { type: "next" });
    expect(a).toMatchObject({ index: 0, phase: "done" });
    const b = storyReducer(a, { type: "next" });
    expect(b).toMatchObject({ index: 1, phase: "play", dir: 1 });
  });

  it("이전 장은 다시 재생하지 않고 끝 상태로 보인다", () => {
    const s = storyReducer({ ...start(3), index: 2 }, { type: "prev" });
    expect(s).toMatchObject({ index: 1, phase: "done", dir: -1 });
  });

  it("처음에서 이전, 끝에서 다음은 제자리다", () => {
    expect(storyReducer(start(3), { type: "prev" })).toEqual(start(3));
    const last: StoryState = { ...start(3), index: 2, phase: "done" };
    expect(storyReducer(last, { type: "next" })).toEqual(last);
  });

  it("손짓으로 넘기면 움직임을 끝내고 바로 다음 장으로 간다", () => {
    expect(storyReducer(start(3), { type: "advance" })).toMatchObject({
      index: 1,
      phase: "play",
    });
  });

  it("움직임 줄이기면 어느 장이든 바로 끝 상태다", () => {
    const s = storyReducer(start(3, true), { type: "next" });
    expect(s).toMatchObject({ index: 1, phase: "done" });
    expect(s.dir).toBe(0);
  });

  it("전환이 끝나면 밀려난 장을 치운다", () => {
    const moved = storyReducer(
      { ...start(3), phase: "done" },
      { type: "next" },
    );
    expect(moved.from).toBe(0);
    expect(storyReducer(moved, { type: "settle" }).from).toBeNull();
  });

  it("끝나는 시각이 지나면 끝 상태가 된다", () => {
    expect(storyReducer(start(3), { type: "finish" }).phase).toBe("done");
  });
});

describe("V68 장 목록", () => {
  it("데이터가 없는 장은 목록에서 빠진다(진행 칸 수도 준다)", () => {
    const defs = [def("cover"), def("words", (d) => d.n > 0), def("summary")];
    expect(pickChapters(defs, { n: 1 }).map((c) => c.id)).toEqual([
      "cover",
      "words",
      "summary",
    ]);
    expect(pickChapters(defs, { n: 0 }).map((c) => c.id)).toEqual([
      "cover",
      "summary",
    ]);
  });

  it("건너뛰기는 한 장 요약으로, 요약이 없으면 마지막 장으로 간다", () => {
    expect(
      skipIndex(pickChapters([def("a"), def("summary"), def("z")], { n: 1 })),
    ).toBe(1);
    expect(skipIndex(pickChapters([def("a"), def("z")], { n: 1 }))).toBe(1);
  });
});

describe("V69 주소 해시와 다시 열기", () => {
  const chapters = pickChapters([def("cover"), def("a"), def("summary")], {
    n: 1,
  });

  it("지금 장 번호(1부터)를 해시로 남긴다", () => {
    expect(chapterHash(0)).toBe("#c=1");
    expect(chapterHash(2)).toBe("#c=3");
  });

  it("해시가 있으면 그 장에서 열고, 범위 밖이면 무시한다", () => {
    expect(openingIndex(chapters, "#c=2", false)).toEqual({
      index: 1,
      resumed: false,
    });
    expect(openingIndex(chapters, "#c=9", false)).toEqual({
      index: 0,
      resumed: false,
    });
  });

  it("전에 본 적이 있고 해시가 없으면 한 장 요약부터 연다", () => {
    expect(openingIndex(chapters, "", true)).toEqual({
      index: 2,
      resumed: true,
    });
    expect(openingIndex(chapters, "", false)).toEqual({
      index: 0,
      resumed: false,
    });
  });
});
