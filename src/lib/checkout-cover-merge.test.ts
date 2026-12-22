// V153 표지 사진 선택과 1년 요약 한 줄을 사람별 행에 합친다 (#395, upload.ts --cover)
import { describe, expect, it } from "vitest";
import {
  mergeCover,
  type CoverLines,
  type CoverPicks,
} from "../../scripts/year-review/cover-merge.ts";
import type { YearReviewPerson } from "./year-review";

const hash = (n: number) => String(n).repeat(64).slice(0, 64);
const path = (n: number) => `year-review/2026/cover/${hash(n)}.jpg`;

// 합치기가 보는 칸만 채운 시험용 행
const row = (memberId: string, extra: object = {}): YearReviewPerson => {
  const value: unknown = {
    year: 2026,
    memberId,
    who: memberId,
    cover: [{ kind: "quote", text: "예전 조각" }],
    ...extra,
  };
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- 시험용 값
  return value as YearReviewPerson;
};

const picks = (
  people: { memberId: string; slots: number[] }[],
  year = 2026,
): CoverPicks => ({
  year,
  people: people.map(({ memberId, slots }) => ({
    memberId,
    who: memberId,
    photos: slots.map((n, i) => ({
      slot: i + 1,
      id: hash(n),
      storagePath: path(n),
      uploaded: n === 1,
      localFile: `assets/${hash(n)}.jpg`,
    })),
  })),
});

const lines = (people: [string, string][]): CoverLines => ({
  year: 2026,
  people: people.map(([memberId, coverLine]) => ({
    memberId,
    who: memberId,
    coverLine,
  })),
});

describe("V153 표지 합치기", () => {
  it("V153 사진은 자리 순서대로 cover가 되고 한 줄은 coverLine이 된다", () => {
    const pick = picks([{ memberId: "a", slots: [3, 1, 2] }]);
    pick.people[0]!.photos.reverse();
    pick.people[0]!.photos.forEach((p, i) => (p.slot = 3 - i));
    const out = mergeCover(
      [row("a"), row("b", { coverLine: "그대로" })],
      pick,
      lines([["a", "  화분을 늘렸다 "]]),
      2026,
    );
    expect(out.problems).toEqual([]);
    expect(out.rows[0]!.cover).toEqual(
      [3, 1, 2].map((n) => ({ kind: "photo", src: path(n), size: "large" })),
    );
    expect(out.rows[0]!.coverLine).toBe("화분을 늘렸다");
    // 파일에 없는 멤버는 건드리지 않는다
    expect(out.rows[1]).toEqual(row("b", { coverLine: "그대로" }));
    expect(out.photos.map((p) => p.storagePath)).toEqual([3, 1, 2].map(path));
  });

  it("V153 사진의 초점(focus)은 cover에 그대로 옮기고, 범위를 벗어나면 문제로 남긴다", () => {
    const pick = picks([{ memberId: "a", slots: [1, 2] }]);
    pick.people[0]!.photos[0]!.focus = { x: 30, y: 15 };
    const out = mergeCover([row("a")], pick, null, 2026);
    expect(out.problems).toEqual([]);
    expect(out.rows[0]!.cover).toEqual([
      { kind: "photo", src: path(1), size: "large", focus: { x: 30, y: 15 } },
      { kind: "photo", src: path(2), size: "large" },
    ]);
    pick.people[0]!.photos[1]!.focus = { x: 120, y: 50 };
    expect(mergeCover([row("a")], pick, null, 2026).problems).toHaveLength(1);
  });

  it("V153 사진 0장으로 고른 멤버는 사진 없는 표지가 된다", () => {
    const out = mergeCover(
      [row("a")],
      picks([{ memberId: "a", slots: [] }]),
      null,
      2026,
    );
    expect(out.problems).toEqual([]);
    expect(out.rows[0]!.cover).toEqual([]);
  });

  it.each([
    ["해가 다르다", picks([{ memberId: "a", slots: [1] }], 2025), null],
    ["없는 멤버", picks([{ memberId: "x", slots: [1] }]), null],
    ["사진 5장", picks([{ memberId: "a", slots: [1, 2, 3, 4, 5] }]), null],
    [
      "같은 멤버 두 번",
      picks([
        { memberId: "a", slots: [1] },
        { memberId: "a", slots: [2] },
      ]),
      null,
    ],
    ["빈 한 줄", picks([]), lines([["a", "  "]])],
    ["한 줄이 너무 길다", picks([]), lines([["a", "가".repeat(61)]])],
    ["한 줄의 멤버가 없다", picks([]), lines([["x", "한 줄"]])],
  ] as const)("V153 %s면 문제로 남긴다", (_, pick, line) => {
    expect(
      mergeCover([row("a")], pick, line, 2026).problems.length,
    ).toBeGreaterThan(0);
  });

  it("V153 표지 경로가 아니거나 자리가 겹치면 문제로 남긴다", () => {
    const bad = picks([{ memberId: "a", slots: [1, 2] }]);
    bad.people[0]!.photos[0]!.storagePath = "images/other.jpg";
    bad.people[0]!.photos[1]!.slot = 1;
    const { problems } = mergeCover([row("a")], bad, null, 2026);
    expect(problems.some((p) => p.includes("images/other.jpg"))).toBe(true);
    expect(problems.some((p) => p.includes("자리"))).toBe(true);
  });
});
