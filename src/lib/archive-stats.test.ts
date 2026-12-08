import { describe, expect, it } from "vitest";
import { summarizeArchive, type ArchiveRow } from "./archive-stats";

function article(
  member_id: string,
  session: string,
  nickname: string | null,
): ArchiveRow {
  return {
    member_id,
    session,
    checkin_members:
      nickname === null ? null : { nickname, avatar_url: `${nickname}.png` },
  };
}

describe("옛 아카이브 집계 (V20)", () => {
  it("V20 글 수, 회고 수, 멤버별 글 수를 글 수 내림차순으로 센다", () => {
    const summary = summarizeArchive([
      article("a", "2026-10", "서연"),
      article("b", "2026-10", "민준"),
      article("b", "2026-11", "민준"),
      article("b", "2026-11", "민준"),
    ]);

    expect(summary.articleCount).toBe(4);
    expect(summary.sessionCount).toBe(2);
    expect(summary.members).toEqual([
      {
        member_id: "b",
        nickname: "민준",
        avatar_url: "민준.png",
        articleCount: 3,
      },
      {
        member_id: "a",
        nickname: "서연",
        avatar_url: "서연.png",
        articleCount: 1,
      },
    ]);
  });

  it("V20 작성자 정보가 없으면 알 수 없음으로 센다", () => {
    const summary = summarizeArchive([article("x", "2026-10", null)]);

    expect(summary.members).toEqual([
      {
        member_id: "x",
        nickname: "알 수 없음",
        avatar_url: null,
        articleCount: 1,
      },
    ]);
  });

  it("V20 글이 없으면 모두 0이다", () => {
    expect(summarizeArchive([])).toEqual({
      articleCount: 0,
      sessionCount: 0,
      members: [],
    });
  });
});
