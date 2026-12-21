// 사람별 체크아웃 데이터의 합격 기준 (docs/acceptance.md V81~V89, #328)
import { describe, expect, it } from "vitest";
import type { YearReviewSourcePost } from "./year-review";
import {
  STANDOUT_COMMENTS,
  firstSentence,
  overlapFor,
  personPosts,
  personProblems,
  personThemes,
  reviewThemeMerge,
  standoutNumbers,
} from "./year-review-person";

let seq = 0;
function post(p: Partial<YearReviewSourcePost>): YearReviewSourcePost {
  seq += 1;
  return {
    id: `p${seq}`,
    memberId: "m1",
    nickname: "대니",
    title: `글 ${seq}`,
    session: "2026-01",
    createdAt: `2026-01-1${seq % 9}T00:00:00Z`,
    content: "가나다",
    ...p,
  };
}

describe("많이 쓴 주제와 나와 겹친 사람", () => {
  it("V83 주제마다 그 사람이 쓴 달 목록. 달이 많은 주제부터", () => {
    expect(
      personThemes([
        { month: 1, themes: ["키보드"] },
        { month: 3, themes: ["AI와 같이 일하기", "키보드"] },
        { month: 3, themes: ["키보드"] },
        { month: 5, themes: ["AI와 같이 일하기"] },
        { month: 7, themes: ["키보드"] },
      ]),
    ).toEqual([
      { title: "키보드", months: [1, 3, 7] },
      { title: "AI와 같이 일하기", months: [3, 5] },
    ]);
  });

  it("V83 같은 관심사를 가리키는 이름은 한 이름으로 묶여 달이 합쳐진다. 빠진 이름·모르는 이름·너무 긴 이름은 알리고 제 이름을 쓴다", () => {
    const names = ["독서", "꾸준히 책 읽기", "키보드", "폰 덜 보기"];
    const { problems, rename } = reviewThemeMerge(names, [
      { name: "독서", theme: "책 읽기" },
      { name: "꾸준히 책 읽기", theme: "책 읽기" },
      { name: "키보드", theme: "키보드" },
      { name: "모르는 이름", theme: "책 읽기" },
    ]);
    expect(problems).toHaveLength(2);
    expect(rename("독서")).toBe("책 읽기");
    expect(rename("폰 덜 보기")).toBe("폰 덜 보기");
    expect(
      personThemes(
        [
          { month: 1, themes: ["독서"] },
          { month: 2, themes: ["꾸준히 책 읽기", "독서"] },
          { month: 4, themes: ["꾸준히 책 읽기"] },
        ],
        rename,
      ),
    ).toEqual([{ title: "책 읽기", months: [1, 2, 4] }]);
    const long = reviewThemeMerge(
      ["독서"],
      [{ name: "독서", theme: "가".repeat(20) }],
    );
    expect(long.problems).toHaveLength(1);
    expect(long.rename("독서")).toBe("독서");
  });

  it("V84 주제마다 같은 주제를 쓴 다른 멤버를 모두 담는다 (나는 빼고, 겹친 사람이 많은 주제부터)", () => {
    const all = [
      {
        memberId: "m1",
        who: "대니",
        themes: ["키보드", "AI와 같이 일하기", "커피"],
      },
      { memberId: "m2", who: "벨라", themes: ["AI와 같이 일하기"] },
      {
        memberId: "m3",
        who: "아이리스",
        themes: ["키보드", "AI와 같이 일하기"],
      },
      { memberId: "m4", who: "두도", themes: ["AI와 같이 일하기"] },
    ];
    expect(overlapFor("m1", all)).toEqual([
      {
        theme: "AI와 같이 일하기",
        people: [
          { memberId: "m2", who: "벨라" },
          { memberId: "m3", who: "아이리스" },
          { memberId: "m4", who: "두도" },
        ],
      },
      { theme: "키보드", people: [{ memberId: "m3", who: "아이리스" }] },
    ]);
  });
});

describe("두드러진 숫자와 첫 문장", () => {
  it("V85 제일 먼저 올린 횟수는 모임 수의 3분의 1 이상일 때만, 댓글은 기준 개수 이상일 때만 값이 있다", () => {
    expect(
      standoutNumbers(
        { firsts: 4, comments: STANDOUT_COMMENTS },
        11,
        "2026-08",
      ),
    ).toEqual({
      firsts: { count: 4, meetings: 11 },
      comments: { count: STANDOUT_COMMENTS, since: "2026-08" },
    });
    expect(
      standoutNumbers(
        { firsts: 3, comments: STANDOUT_COMMENTS - 1 },
        11,
        "2026-08",
      ),
    ).toEqual({
      firsts: null,
      comments: null,
    });
    expect(standoutNumbers({ firsts: 0, comments: 0 }, 0, null)).toEqual({
      firsts: null,
      comments: null,
    });
  });

  it("V86 그해 첫 글의 첫 줄. 소제목·사진·공통 질문 줄·8자 안 되는 머리말 줄은 건너뛴다", () => {
    const first = post({
      session: "2026-01",
      createdAt: "2026-01-05T00:00:00Z",
      title: "작은 규칙",
      content:
        "# 1월 회고\n\n![](https://example.invalid/a.png)\n\n올해 가장 기대되는 것은?\n\n**근황**\n\n**매년** 1월 회고에 적는 다짐.\n둘째 줄",
    });
    const later = post({
      session: "2026-01",
      createdAt: "2026-01-09T00:00:00Z",
    });
    expect(
      firstSentence([later, first], (m) =>
        m === 1 ? "올해 가장 기대되는 것은?" : null,
      ),
    ).toEqual({
      month: 1,
      retroId: first.id,
      title: "작은 규칙",
      text: "매년 1월 회고에 적는 다짐.",
    });
    expect(firstSentence([], () => null)).toBeNull();
  });

  it("V86 그해 첫 글은 모임 달이 가장 이른 글이다 (2월 글을 1월 글보다 먼저 올렸어도 1월 글)", () => {
    const feb = post({
      session: "2026-02",
      createdAt: "2026-02-01T00:00:00Z",
      content: "2월에는 저런 이야기를 썼다.",
    });
    const jan = post({
      session: "2026-01",
      createdAt: "2026-03-01T00:00:00Z",
      content: "1월에는 이런 이야기를 썼다.",
    });
    expect(firstSentence([feb, jan])?.retroId).toBe(jan.id);
  });
});

describe("모으기·검사·캐시", () => {
  it("V87 공지글과 제외 목록의 글(같은 글 두 번 올림)은 빠지고, 모임 달 순서(같은 달이면 올린 순서)로 놓인다", () => {
    const notice = post({ title: "<임시 공지글> 디스코드" });
    const dup = post({});
    const late = post({ createdAt: "2026-02-01T00:00:00Z" });
    const early = post({ createdAt: "2026-01-01T00:00:00Z" });
    const other = post({ memberId: "m2" });
    expect(
      personPosts([notice, dup, late, early, other], "m1", [dup.id]).map(
        (p) => p.id,
      ),
    ).toEqual([early.id, late.id]);
  });

  it("V89 올리기 전 검사: 해·멤버·글 id가 맞지 않거나 나의 기록이 없으면 올리지 않는다", () => {
    const person = {
      year: 2026,
      memberId: "m1",
      who: "대니",
      first: { month: 1, retroId: "r1", title: "t", text: "첫 줄" },
      numbers: { posts: 1, chars: 3, months: [1], meetings: 11 },
      standout: { firsts: null, comments: null },
      words: null,
      themes: [],
      lines: [
        { month: 1, retroId: "r1", text: "한 줄", source: "summary" as const },
      ],
      stories: [],
      overlap: [],
      record: [{ name: "빈칸 없는 달력", reason: "열 번 썼다" }],
    };
    const ctx = {
      year: 2026,
      memberIds: new Set(["m1"]),
      retroIds: new Set(["r1"]),
    };
    expect(personProblems(person, ctx)).toEqual([]);
    expect(personProblems({ ...person, year: 2025 }, ctx)).toHaveLength(1);
    expect(personProblems({ ...person, memberId: "m9" }, ctx)).toHaveLength(1);
    expect(
      personProblems(
        { ...person, lines: [{ ...person.lines[0]!, retroId: "r9" }] },
        ctx,
      ),
    ).toHaveLength(1);
    expect(personProblems({ ...person, record: null }, ctx)).toHaveLength(1);
  });
});
