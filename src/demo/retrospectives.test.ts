// D4 둘러보기 예시 데이터 B: 회고 글·댓글·반응 (#294, 에픽 #290)
import { describe, expect, it } from "vitest";
import { DEMO_NOW as DEMO_NOW_DATE } from "../lib/clock";
import {
  getAnnualReviewYear,
  getMeetingMonth,
  getRecordMeeting,
  makeRecordPreview,
} from "../lib/record";
import type { Comment, Reaction, Retrospective } from "../types";
import { DEMO_COMMENTS } from "./comments";
import { DEMO_ENGAGEMENT } from "./engagement";
import { DEMO_REACTIONS } from "./reactions";
import {
  DEMO_MEMBER_IDS,
  DEMO_RETROSPECTIVES,
  DEMO_RETROSPECTIVE_BODIES,
} from "./retrospectives";

// 둘러보기의 "오늘"(2027-01-20)
const DEMO_NOW = DEMO_NOW_DATE.getTime();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MEMBERS = Object.entries(DEMO_MEMBER_IDS);
const MEMBER_BY_ID = new Map<string, string>(
  MEMBERS.map(([nickname, id]) => [id, nickname]),
);
const ARTICLE_BY_ID = new Map(DEMO_RETROSPECTIVES.map((r) => [r.id, r]));

const charCount = (text: string) => Array.from(text).length;
const hostOf = (url: string) => new URL(url).hostname;

describe("D4 글 목록과 본문", () => {
  it("D4 멤버 다섯 명의 id와 닉네임이 에픽에서 정한 값이다", () => {
    expect(DEMO_MEMBER_IDS).toEqual({
      도토리: "00000000-0000-4000-8000-000000000001",
      새벽코더: "00000000-0000-4000-8000-000000000002",
      민트: "00000000-0000-4000-8000-000000000003",
      구름: "00000000-0000-4000-8000-000000000004",
      라떼: "00000000-0000-4000-8000-000000000005",
    });
  });

  it("D4 글은 45편 안팎이고 id는 UUID 모양으로 겹치지 않는다", () => {
    expect(DEMO_RETROSPECTIVES.length).toBeGreaterThanOrEqual(42);
    expect(DEMO_RETROSPECTIVES.length).toBeLessThanOrEqual(48);
    const ids = DEMO_RETROSPECTIVES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(UUID);
  });

  it("D4 목록은 글 목록 쿼리처럼 created_at 내림차순이다", () => {
    const times = DEMO_RETROSPECTIVES.map((r) => Date.parse(r.created_at));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it("D4 모든 글의 작성자는 가상 멤버이고 닉네임이 맞다", () => {
    for (const r of DEMO_RETROSPECTIVES) {
      expect(MEMBER_BY_ID.has(r.member_id)).toBe(true);
      expect(r.checkin_members).toEqual({
        nickname: MEMBER_BY_ID.get(r.member_id),
        avatar_url: null,
      });
    }
  });

  it("D4 content_type은 url, parse_status는 ok, 직접 쓴 글은 없다", () => {
    for (const r of DEMO_RETROSPECTIVES) {
      expect(r.content_type).toBe("url");
      expect(r.parse_status).toBe("ok");
    }
  });

  it("D4 글마다 고른 감정 얼굴이 있다", () => {
    for (const r of DEMO_RETROSPECTIVES) expect(r.avatar).not.toBeNull();
    const faces = new Set(
      DEMO_RETROSPECTIVES.map((r) => JSON.stringify(r.avatar)),
    );
    expect(faces.size).toBeGreaterThan(20);
  });

  it("D4 본문은 편당 400~800자 평문 마크다운이다 (JSON·HTML 아님)", () => {
    for (const r of DEMO_RETROSPECTIVES) {
      const body = DEMO_RETROSPECTIVE_BODIES[r.id];
      expect(body, r.title).toBeDefined();
      expect(body?.id).toBe(r.id);
      expect(body?.content_html).toBeNull();
      const markdown = body?.content_markdown ?? "";
      expect(charCount(markdown), r.title).toBeGreaterThanOrEqual(400);
      expect(charCount(markdown), r.title).toBeLessThanOrEqual(800);
      expect(markdown.trimStart().startsWith("{"), r.title).toBe(false);
      expect(markdown, r.title).not.toMatch(/<\/?[a-z][^>]*>/i);
    }
    expect(Object.keys(DEMO_RETROSPECTIVE_BODIES)).toHaveLength(
      DEMO_RETROSPECTIVES.length,
    );
  });

  it("D4 preview는 본문에서 계산한 값과 같다 (손으로 쓰지 않는다)", () => {
    for (const r of DEMO_RETROSPECTIVES) {
      const markdown = DEMO_RETROSPECTIVE_BODIES[r.id]?.content_markdown ?? "";
      expect(r.preview, r.title).toBe(makeRecordPreview(markdown));
    }
  });

  it("D4 제목은 비어 있지 않고 겹치지 않는다", () => {
    const titles = DEMO_RETROSPECTIVES.map((r) => r.title);
    for (const title of titles) expect(title.trim().length).toBeGreaterThan(0);
    expect(new Set(titles).size).toBe(titles.length);
  });
});

describe("D4 모임·작성자 분포", () => {
  const byMeeting = new Map<string, Retrospective[]>();
  for (const r of DEMO_RETROSPECTIVES) {
    const month = getMeetingMonth(r.session) ?? "";
    byMeeting.set(month, [...(byMeeting.get(month) ?? []), r]);
  }

  it("D4 2026-02~12 월간 모임 11번과 2027-01 연간 회고, 12달 모두 글이 있다", () => {
    const months = [...byMeeting.keys()].sort();
    expect(months).toEqual([
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
  });

  it("D4 연간 회고(2027-01)에는 다섯 명이 모두 쓴다", () => {
    expect(getAnnualReviewYear("2027-01")).toBe(2026);
    const writers = byMeeting.get("2027-01")?.map((r) => r.member_id) ?? [];
    expect(new Set(writers)).toEqual(new Set(Object.values(DEMO_MEMBER_IDS)));
  });

  it("D4 한 모임에 한 사람이 두 편 쓰지 않는다", () => {
    for (const [month, articles] of byMeeting) {
      const writers = articles.map((r) => r.member_id);
      expect(new Set(writers).size, month).toBe(writers.length);
    }
  });

  it("D4 멤버가 매달 다 쓰지는 않지만 모두 여러 번 쓴다", () => {
    for (const [nickname, id] of MEMBERS) {
      const written = DEMO_RETROSPECTIVES.filter((r) => r.member_id === id);
      expect(written.length, nickname).toBeGreaterThanOrEqual(6);
      expect(written.length, nickname).toBeLessThan(byMeeting.size);
    }
  });

  it("D4 한 모임에 2~5편이 있다", () => {
    for (const [month, articles] of byMeeting) {
      expect(articles.length, month).toBeGreaterThanOrEqual(2);
      expect(articles.length, month).toBeLessThanOrEqual(5);
    }
  });

  it("D4 발표 순서는 모임 안에서 1부터 이어지고 created_at이 그 모임 날짜 안이다", () => {
    for (const [month, articles] of byMeeting) {
      const orders = articles.map((r) => r.presentation_order).sort();
      expect(orders, month).toEqual(articles.map((_, i) => i + 1));
      const meetingDate = getRecordMeeting(month, []).date ?? "";
      for (const r of articles) {
        expect(r.created_at.slice(0, 7), r.title).toBe(month);
        expect(r.created_at.slice(0, 10) < meetingDate, r.title).toBe(true);
        expect(Date.parse(r.created_at)).toBeLessThan(DEMO_NOW);
        expect(r.updated_at).toBe(r.created_at);
      }
    }
  });
});

describe("D4 원문 링크는 가상 주소다", () => {
  it("D4 source_url은 .example 도메인뿐이고 notion·tistory·other가 섞여 있다", () => {
    const types = new Set<string>();
    for (const r of DEMO_RETROSPECTIVES) {
      expect(r.source_url, r.title).not.toBeNull();
      const host = hostOf(r.source_url ?? "");
      expect(host.endsWith(".example"), r.title).toBe(true);
      if (r.source_type === "notion") expect(host).toContain("notion");
      if (r.source_type === "tistory") expect(host).toContain("tistory");
      if (r.source_type === "other") {
        expect(host).not.toContain("notion");
        expect(host).not.toContain("tistory");
      }
      types.add(r.source_type);
    }
    expect(types).toEqual(new Set(["notion", "tistory", "other"]));
  });

  it("D4 같은 멤버는 늘 같은 블로그를 쓴다", () => {
    for (const [nickname, id] of MEMBERS) {
      const hosts = new Set(
        DEMO_RETROSPECTIVES.filter((r) => r.member_id === id).map((r) =>
          hostOf(r.source_url ?? ""),
        ),
      );
      expect(hosts.size, nickname).toBe(1);
    }
  });
});

describe("D4 실제 개인정보 없음", () => {
  const everything = JSON.stringify({
    DEMO_RETROSPECTIVES,
    DEMO_RETROSPECTIVE_BODIES,
    DEMO_COMMENTS,
    DEMO_REACTIONS,
  });

  it("D4 이메일 주소·전화번호 모양이 없다", () => {
    expect(everything).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    expect(everything).not.toMatch(/\b0\d{1,2}-\d{3,4}-\d{4}\b/);
  });

  it("D4 http 주소는 모두 .example 도메인이다 (운영·실제 서비스 주소 없음)", () => {
    const urls = everything.match(/https?:\/\/[^\s"\\)]+/g) ?? [];
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(hostOf(url).endsWith(".example")).toBe(true);
  });

  it("D4 운영 서비스·실제 사람과 회사를 가리키는 이름이 없다", () => {
    for (const word of [
      "supabase",
      "vercel",
      "dwook",
      "jiwook",
      "danny",
      "codiplay",
      "checkin.",
      "discord.com",
    ])
      expect(everything.toLowerCase()).not.toContain(word);
  });
});

describe("D4 댓글", () => {
  it("D4 모든 댓글은 있는 글과 가상 멤버를 가리키고 닉네임이 맞다", () => {
    expect(DEMO_COMMENTS.length).toBeGreaterThanOrEqual(50);
    const ids = DEMO_COMMENTS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of DEMO_COMMENTS) {
      expect(c.id).toMatch(UUID);
      expect(ARTICLE_BY_ID.has(c.retrospective_id)).toBe(true);
      expect(MEMBER_BY_ID.has(c.member_id)).toBe(true);
      expect(c.checkin_members).toEqual({
        nickname: MEMBER_BY_ID.get(c.member_id),
        avatar_url: null,
      });
      expect(c.body.trim().length).toBeGreaterThan(0);
    }
  });

  it("D4 댓글은 글이 올라온 뒤, 둘러보기의 오늘 전에 달렸고 created_at 오름차순이다", () => {
    for (const c of DEMO_COMMENTS) {
      const article = ARTICLE_BY_ID.get(c.retrospective_id);
      expect(Date.parse(c.created_at)).toBeGreaterThan(
        Date.parse(article?.created_at ?? ""),
      );
      expect(Date.parse(c.created_at)).toBeLessThan(DEMO_NOW);
      expect(c.updated_at).toBe(c.created_at);
    }
    const times = DEMO_COMMENTS.map((c) => Date.parse(c.created_at));
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("D4 댓글이 하나도 없는 글과 여러 개 달린 글이 모두 있다", () => {
    const counts = DEMO_RETROSPECTIVES.map(
      (r) => DEMO_COMMENTS.filter((c) => c.retrospective_id === r.id).length,
    );
    expect(counts.some((n) => n === 0)).toBe(true);
    expect(counts.some((n) => n >= 3)).toBe(true);
  });

  it("D4 도토리 글에는 다른 멤버의 댓글이 달려 프로필 받은 댓글이 비지 않는다", () => {
    const mine = new Set(
      DEMO_RETROSPECTIVES.filter(
        (r) => r.member_id === DEMO_MEMBER_IDS.도토리,
      ).map((r) => r.id),
    );
    const received = DEMO_COMMENTS.filter(
      (c) =>
        mine.has(c.retrospective_id) && c.member_id !== DEMO_MEMBER_IDS.도토리,
    );
    expect(received.length).toBeGreaterThanOrEqual(8);
  });
});

describe("D4 반응", () => {
  const targetExists = (r: Reaction) =>
    r.target_type === "retrospective"
      ? ARTICLE_BY_ID.has(r.target_id)
      : DEMO_COMMENTS.some((c: Comment) => c.id === r.target_id);

  it("D4 모든 반응은 있는 글·댓글과 가상 멤버를 가리키고 닉네임이 맞다", () => {
    expect(DEMO_REACTIONS.length).toBeGreaterThanOrEqual(80);
    for (const r of DEMO_REACTIONS) {
      expect(r.id).toMatch(UUID);
      expect(targetExists(r)).toBe(true);
      expect(r.checkin_members).toEqual({
        nickname: MEMBER_BY_ID.get(r.member_id),
      });
    }
    const ids = DEMO_REACTIONS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("D4 같은 사람이 같은 대상에 같은 이모지를 두 번 누르지 않고, 자기 글에는 누르지 않는다", () => {
    const seen = new Set<string>();
    for (const r of DEMO_REACTIONS) {
      const key = `${r.target_id}|${r.member_id}|${r.emoji}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      if (r.target_type === "retrospective")
        expect(ARTICLE_BY_ID.get(r.target_id)?.member_id).not.toBe(r.member_id);
    }
  });

  it("D4 반응은 대상이 생긴 뒤, 둘러보기의 오늘 전에 눌렸다", () => {
    for (const r of DEMO_REACTIONS) {
      const target =
        r.target_type === "retrospective"
          ? ARTICLE_BY_ID.get(r.target_id)
          : DEMO_COMMENTS.find((c) => c.id === r.target_id);
      expect(Date.parse(r.created_at)).toBeGreaterThan(
        Date.parse(target?.created_at ?? ""),
      );
      expect(Date.parse(r.created_at)).toBeLessThan(DEMO_NOW);
    }
  });

  it("D4 댓글에 달린 반응도 일부 있다", () => {
    expect(DEMO_REACTIONS.some((r) => r.target_type === "comment")).toBe(true);
  });
});

describe("D4 참여 신호는 댓글·반응에서 계산한다", () => {
  it("D4 글마다 한 줄이 있고 댓글 수·반응 수가 데이터와 맞는다", () => {
    expect(DEMO_ENGAGEMENT).toHaveLength(DEMO_RETROSPECTIVES.length);
    for (const r of DEMO_RETROSPECTIVES) {
      const row = DEMO_ENGAGEMENT.find((e) => e.retrospective_id === r.id);
      expect(row, r.title).toBeDefined();
      expect(row?.comment_count).toBe(
        DEMO_COMMENTS.filter((c) => c.retrospective_id === r.id).length,
      );
      // 뷰와 같이 글에 직접 단 반응만 센다 (댓글 반응 제외)
      expect(row?.reaction_count).toBe(
        DEMO_REACTIONS.filter(
          (x) => x.target_type === "retrospective" && x.target_id === r.id,
        ).length,
      );
    }
  });

  it("D4 반응 이모지는 많이 눌린 순(같으면 이모지 순) 최대 3개다", () => {
    for (const row of DEMO_ENGAGEMENT) {
      const tally = new Map<string, number>();
      for (const x of DEMO_REACTIONS)
        if (
          x.target_type === "retrospective" &&
          x.target_id === row.retrospective_id
        )
          tally.set(x.emoji, (tally.get(x.emoji) ?? 0) + 1);
      const expected = [...tally]
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
        .slice(0, 3)
        .map(([emoji]) => emoji);
      expect(row.reaction_emojis).toEqual(expected);
    }
  });
});
