// 사람별 체크아웃 데이터의 합격 기준 (docs/acceptance.md V81~V89, #328)
import { describe, expect, it } from "vitest";
import type { YearReviewSourcePost } from "./year-review";
import { personPosts, personProblems } from "./year-review-person";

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
