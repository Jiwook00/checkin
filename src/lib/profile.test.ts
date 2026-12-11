import { describe, expect, it } from "vitest";
import type { AvatarColor, AvatarConfig } from "../types";
import {
  getProfileFirstMonth,
  getProfileMoodRows,
  getProfileStreak,
  getProfileTotals,
} from "./profile";

const NOW = new Date("2026-12-10T03:00:00Z");

function face(color: AvatarColor): AvatarConfig {
  return { color, shape: "round", eyes: "dots", nose: "dot", mouth: "smile" };
}

function article(
  id: string,
  member_id: string,
  session: string,
  options: {
    title?: string;
    created_at?: string;
    presentation_order?: number | null;
    avatar?: AvatarConfig | null;
  } = {},
) {
  return {
    id,
    member_id,
    session,
    title: options.title ?? "회고 제목",
    created_at: options.created_at ?? "2026-01-01T00:00:00Z",
    presentation_order: options.presentation_order ?? null,
    avatar: options.avatar === undefined ? face("blue") : options.avatar,
  };
}

// 회고 세션 "YYYY-MM"은 다음 달 모임이다. 모임 달 m을 쓰려면 세션은 그 전달이다.
const KIM = "kim";
const LEE = "lee";

describe("프로필: 연속 참여", () => {
  it("V30 가장 최근에 끝난 모임 달부터 거꾸로 글이 이어진 달 수를 센다", () => {
    const articles = [
      article("k1", KIM, "2026-10"), // 2026-11 모임
      article("k2", KIM, "2026-09"), // 2026-10
      article("k3", KIM, "2026-08"), // 2026-09
      article("l1", LEE, "2026-07"), // 2026-08: 다른 멤버만 씀 → 끊김
      article("k0", KIM, "2026-06"), // 2026-07: 끊김 너머라 세지 않는다
    ];
    expect(getProfileStreak(KIM, articles, [], NOW)).toBe(3);
  });

  it("V30 가장 최근에 끝난 모임 달에 글이 없으면 0이다", () => {
    const articles = [
      article("k1", KIM, "2026-09"), // 2026-10
      article("l1", LEE, "2026-10"), // 2026-11 모임은 끝났고 김만 안 썼다
    ];
    expect(getProfileStreak(KIM, articles, [], NOW)).toBe(0);
  });

  it("V30 다가오는 모임 달은 그달 글이 있을 때만 세고, 없어도 끊지 않는다", () => {
    const past = [
      article("k1", KIM, "2026-10"), // 2026-11 모임(14일, 끝남)
      article("k2", KIM, "2026-09"), // 2026-10
    ];
    // 2026-12 모임(12일)은 오늘(10일) 기준 다가오는 모임이다.
    expect(getProfileStreak(KIM, past, [], NOW)).toBe(2);
    const withUpcoming = [...past, article("k3", KIM, "2026-11")];
    expect(getProfileStreak(KIM, withUpcoming, [], NOW)).toBe(3);
    // 다가오는 달에 다른 멤버만 글을 올려도 김의 연속은 그대로다.
    const othersOnly = [...past, article("l1", LEE, "2026-11")];
    expect(getProfileStreak(KIM, othersOnly, [], NOW)).toBe(2);
  });

  it("V30 아무도 글을 쓰지 않은 모임 달(2025년 1월)은 건너뛰고 끊김으로 세지 않는다", () => {
    const articles = [
      article("k1", KIM, "2025-01"), // 2025-02 모임
      article("k2", KIM, "2024-11"), // 2024-12 모임. 2025-01 모임(세션 2024-12)은 아무도 안 씀
      article("k3", KIM, "2024-10"), // 2024-11
    ];
    const now = new Date("2025-03-01T03:00:00Z");
    expect(getProfileStreak(KIM, articles, [], now)).toBe(3);
  });

  it("V30 연말 회고(V25)와 해가 바뀌는 12월 세션이 이어진다", () => {
    const articles = [
      article("k1", KIM, "2026-01"), // 2026-02 모임
      article("k2", KIM, "2025-12"), // 2026-01 모임(해를 넘는다)
      article("k3", KIM, "2025-11"), // 2025-12 모임(연간 회고 2025)
      article("k4", KIM, "2025-10"), // 2025-11 모임
    ];
    const now = new Date("2026-03-01T03:00:00Z");
    expect(getProfileStreak(KIM, articles, [], now)).toBe(4);
  });

  it("V30 확정된 투표 날짜가 지났는지로 끝난 모임을 가른다", () => {
    const poll = {
      year: 2026,
      month: 12,
      status: "confirmed",
      confirmed_date: "2026-12-09",
    } as const;
    // 12월 모임을 9일로 확정했으면 10일에는 끝난 모임이다. 글이 없으면 0.
    const articles = [
      article("k1", KIM, "2026-10"),
      article("l1", LEE, "2026-11"),
    ];
    expect(getProfileStreak(KIM, articles, [poll], NOW)).toBe(0);
  });

  it("V30 글이 없는 멤버는 0이다", () => {
    expect(
      getProfileStreak(KIM, [article("l1", LEE, "2026-10")], [], NOW),
    ).toBe(0);
    expect(getProfileStreak(KIM, [], [], NOW)).toBe(0);
  });
});

describe("프로필: 감정 줄", () => {
  it("V31 첫 글의 해부터 올해까지 가까운 해가 먼저이고 해마다 열두 칸이다", () => {
    const rows = getProfileMoodRows(
      KIM,
      [article("a", KIM, "2024-05"), article("b", KIM, "2026-10")],
      NOW,
    );
    expect(rows.map((row) => row.year)).toEqual([2026, 2025, 2024]);
    for (const row of rows) expect(row.cells).toHaveLength(12);
    expect(rows[0]!.cells[10]?.articleId).toBe("b");
    expect(rows[2]!.cells[5]?.articleId).toBe("a");
  });

  it("V31 글이 없는 달은 빈 칸이다", () => {
    const [row] = getProfileMoodRows(KIM, [article("a", KIM, "2026-10")], NOW);
    expect(row!.cells.filter((cell) => cell !== null)).toHaveLength(1);
    expect(row!.cells[0]).toBeNull();
    expect(row!.cells[11]).toBeNull();
  });

  it("V31 칸은 글의 모임 달에 놓는다: 12월 세션은 다음 해 1월 칸이다", () => {
    const rows = getProfileMoodRows(
      KIM,
      [article("annual", KIM, "2023-12", { avatar: face("pink") })],
      NOW,
    );
    expect(rows.map((row) => row.year)).toEqual([2026, 2025, 2024]);
    expect(rows[2]!.cells[0]?.articleId).toBe("annual");
  });

  it("V31 한 달에 글이 여럿이면 카드 순서의 앞 글에서 제목과 감정 얼굴을 가져온다", () => {
    const avatar = {
      ...face("green"),
      shape: "blob3",
      eyes: "wink",
      nose: "hook",
      mouth: "grin",
      brows: "worried",
      cheeks: "freckles",
      extra: "sprout",
    } satisfies AvatarConfig;
    const rows = getProfileMoodRows(
      KIM,
      [
        article("late", KIM, "2026-10", {
          title: "두 번째 회고",
          created_at: "2026-11-02T00:00:00Z",
          avatar: face("red"),
        }),
        article("early", KIM, "2026-10", {
          title: "첫 번째 회고",
          created_at: "2026-11-01T00:00:00Z",
          avatar,
        }),
        article("high", KIM, "2026-09", {
          presentation_order: 700,
          avatar: face("yellow"),
        }),
        article("low", KIM, "2026-09", {
          presentation_order: 20,
          avatar: face("navy"),
        }),
        article("none", KIM, "2026-08", {
          created_at: "2026-08-01T00:00:00Z",
          avatar: face("gray"),
        }),
        article("ordered", KIM, "2026-08", {
          created_at: "2026-09-01T00:00:00Z",
          presentation_order: 5,
          avatar: face("teal"),
        }),
      ],
      NOW,
    );
    const cells = rows[0]!.cells;
    expect(cells[10]).toEqual({
      articleId: "early",
      title: "첫 번째 회고",
      avatar,
    });
    expect(cells[9]?.articleId).toBe("high");
    expect(cells[8]?.articleId).toBe("ordered");
  });

  it("V31 얼굴을 저장하지 않은 글도 링크할 수 있는 칸으로 남긴다", () => {
    const [row] = getProfileMoodRows(
      KIM,
      [article("a", KIM, "2026-10", { avatar: null })],
      NOW,
    );
    expect(row!.cells[10]).toEqual({
      articleId: "a",
      title: "회고 제목",
      avatar: null,
    });
  });

  it("V31 다른 멤버의 글은 칸에 넣지 않고, 글이 없으면 줄도 없다", () => {
    expect(
      getProfileMoodRows(KIM, [article("l", LEE, "2026-10")], NOW),
    ).toEqual([]);
  });

  it("V31 올해보다 뒤의 모임 달 글(12월 세션)은 그 해 줄을 만든다", () => {
    const rows = getProfileMoodRows(KIM, [article("a", KIM, "2026-12")], NOW);
    expect(rows.map((row) => row.year)).toEqual([2027]);
    expect(rows[0]!.cells[0]?.articleId).toBe("a");
  });
});

describe("프로필: 첫 모임 달", () => {
  it("V32 그 멤버의 가장 이른 글의 모임 달이다", () => {
    const articles = [
      article("a", KIM, "2025-12"),
      article("b", KIM, "2024-06"),
      article("c", LEE, "2023-01"),
    ];
    expect(getProfileFirstMonth(KIM, articles)).toBe("2024-07");
  });

  it("V32 12월 세션의 글은 다음 해 1월 모임이다", () => {
    expect(getProfileFirstMonth(KIM, [article("a", KIM, "2023-12")])).toBe(
      "2024-01",
    );
  });

  it("V32 글이 없으면 없음이다", () => {
    expect(
      getProfileFirstMonth(KIM, [article("l", LEE, "2024-01")]),
    ).toBeNull();
    expect(getProfileFirstMonth(KIM, [])).toBeNull();
  });
});

describe("프로필: 숫자", () => {
  const articles = [
    article("a", KIM, "2026-10"),
    article("b", KIM, "2026-11"),
    article("c", LEE, "2026-11"),
  ];
  const signal = (id: string, reaction_count: number, comment_count: number) =>
    [
      id,
      {
        retrospective_id: id,
        reaction_count,
        comment_count,
        reaction_emojis: [],
      },
    ] as const;

  it("V33 그 멤버의 글 수와, 그 글들이 받은 반응·댓글 수를 더한다", () => {
    const engagement = Object.fromEntries([
      signal("a", 2, 1),
      signal("b", 0, 3),
      signal("c", 9, 9),
    ]);
    expect(getProfileTotals(KIM, articles, engagement)).toEqual({
      articles: 2,
      reactions: 2,
      comments: 4,
    });
  });

  it("V33 참여 신호가 없는 글은 0으로 센다. 글이 없으면 모두 0이다", () => {
    expect(getProfileTotals(KIM, articles, {})).toEqual({
      articles: 2,
      reactions: 0,
      comments: 0,
    });
    expect(getProfileTotals("none", articles, {})).toEqual({
      articles: 0,
      reactions: 0,
      comments: 0,
    });
  });
});
