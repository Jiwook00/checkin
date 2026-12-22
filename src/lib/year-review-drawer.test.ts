// V158 서랍 칸 바꾸기: 사람의 한 선반을 입력 파일대로 갈아 끼운다. 다른 사람·다른 선반은 그대로다.
import { describe, expect, it } from "vitest";
import type { YearReviewShelf } from "./year-review";
import { mergeDrawer, type DrawerInput } from "./year-review-drawer";

const entry = (who: string, month: number, retroId = `r-${who}-${month}`) => ({
  retroId,
  who,
  month,
  title: "글",
  excerpt: "발췌",
  images: [`https://old/${who}-${month}.jpg`],
});
const shelves = (): YearReviewShelf[] => [
  {
    key: "restaurant",
    title: "맛집",
    by: "다녀온 곳",
    items: [
      { name: "가", meta: "m", entry: entry("갑", 3) },
      { name: "나", meta: "m", entry: entry("갑", 5) },
      { name: "다", meta: "m", entry: entry("을", 4) },
    ],
  },
  {
    key: "homecook",
    title: "집밥",
    by: "직접 만든 요리",
    items: [{ name: "국", meta: "m", entry: entry("갑", 1) }],
  },
];
const path = (n: string) => `year-review/2026/drawer/${n.padEnd(64, "0")}.jpg`;
const url = (p: string) => `https://cdn/${p}`;
const people = ["갑", "을"];
const input = (
  items: DrawerInput["people"][number]["shelves"],
): DrawerInput => ({
  year: 2026,
  people: [{ who: "갑", shelves: items }],
});

describe("V158 서랍 칸 바꾸기", () => {
  it("V158 입력 순서대로 칸이 놓이고 다른 사람 칸은 그대로다", () => {
    const r = mergeDrawer(
      shelves(),
      people,
      input([
        {
          key: "restaurant",
          items: [
            { name: "새집", image: path("a") },
            { name: "나", image: path("b") },
          ],
        },
      ]),
      2026,
      url,
    );
    expect(r.problems).toEqual([]);
    const mine = r.shelves[0]!.items.filter((i) => i.entry.who === "갑");
    expect(mine.map((i) => i.name)).toEqual(["새집", "나"]);
    expect(r.shelves[0]!.items.find((i) => i.name === "다")).toEqual(
      shelves()[0]!.items[2],
    );
  });

  it("V158 이름이 같은 칸은 그 달·글 정보를 살리고 사진만 바꾼다", () => {
    const r = mergeDrawer(
      shelves(),
      people,
      input([{ key: "restaurant", items: [{ name: "나", image: path("b") }] }]),
      2026,
      url,
    );
    const kept = r.shelves[0]!.items.find((i) => i.name === "나")!;
    expect(kept.entry.month).toBe(5);
    expect(kept.entry.retroId).toBe("r-갑-5");
    expect(kept.entry.images).toEqual([url(path("b"))]);
  });

  it("V158 이름을 바꾸는 칸(from)도 기존 칸의 달·글 정보를 살린다", () => {
    const r = mergeDrawer(
      shelves(),
      people,
      input([
        {
          key: "restaurant",
          items: [{ name: "나2", from: "나", image: path("b") }],
        },
      ]),
      2026,
      url,
    );
    const kept = r.shelves[0]!.items.find((i) => i.name === "나2")!;
    expect(kept.entry).toMatchObject({ month: 5, retroId: "r-갑-5" });
  });

  it("V158 새 칸은 달·글 없이(0·빈 글 id) 들어가고 사진은 올린 주소다", () => {
    const r = mergeDrawer(
      shelves(),
      people,
      input([
        { key: "restaurant", items: [{ name: "새집", image: path("a") }] },
      ]),
      2026,
      url,
    );
    const added = r.shelves[0]!.items.find((i) => i.name === "새집")!;
    expect(added.entry).toMatchObject({ who: "갑", month: 0, retroId: "" });
    expect(added.entry.images).toEqual([url(path("a"))]);
  });

  it("V158 칸이 없는 선반은 그 사람 칸만 비우고, 입력에 없는 선반은 건드리지 않는다", () => {
    const r = mergeDrawer(
      shelves(),
      people,
      input([{ key: "homecook", items: [] }]),
      2026,
      url,
    );
    expect(r.shelves[1]!.items).toEqual([]);
    expect(r.shelves[0]).toEqual(shelves()[0]);
  });

  it("V158 선반·사람·경로·이름이 어긋나면 문제로 알린다", () => {
    const bad = mergeDrawer(
      shelves(),
      people,
      {
        year: 2025,
        people: [
          {
            who: "병",
            shelves: [],
          },
          {
            who: "갑",
            shelves: [
              { key: "game", items: [] },
              {
                key: "restaurant",
                items: [
                  { name: "", image: path("a") },
                  { name: "x", image: "a.jpg" },
                  { name: "중복", image: path("a") },
                  { name: "중복", image: path("b"), month: 13 },
                ],
              },
            ],
          },
        ],
      },
      2026,
      url,
    );
    expect(bad.problems.join("\n")).toMatch(/year/);
    expect(bad.problems.join("\n")).toMatch(/병/);
    expect(bad.problems.join("\n")).toMatch(/game/);
    expect(bad.problems.join("\n")).toMatch(/a\.jpg/);
    expect(bad.problems.join("\n")).toMatch(/이름이 비었어요/);
    expect(bad.problems.join("\n")).toMatch(/중복/);
    expect(bad.problems.join("\n")).toMatch(/달/);
  });

  it("V158 사진 경로를 모아 올릴 사진 목록으로 돌려준다", () => {
    const r = mergeDrawer(
      shelves(),
      people,
      input([
        {
          key: "restaurant",
          items: [
            { name: "새집", image: path("a") },
            { name: "나", image: path("b") },
          ],
        },
      ]),
      2026,
      url,
    );
    expect(r.photos).toEqual([path("a"), path("b")]);
  });
});
