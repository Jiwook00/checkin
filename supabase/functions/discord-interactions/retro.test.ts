// /회고시작 순수 로직 테스트 (#217). E22~E24
//
// 오늘 모임 고르기, 발표 순서, 메시지 조립. DB·디스코드 호출은 index.test.ts 가 본다

import {
  assert,
  assertEquals,
  assertFalse,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import {
  buildRetroMessage,
  orderArticles,
  pickMeeting,
  previousSession,
  type RetroArticle,
  type RetroPoll,
  seoulToday,
} from "./retro.ts";

const SITE = "https://site.test";
const TODAY = "2026-12-12";

const poll = (over: Partial<RetroPoll> = {}): RetroPoll => ({
  id: "poll-1",
  type: "online",
  status: "confirmed",
  session: "2026-12",
  confirmed_date: TODAY,
  ...over,
});

const article = (over: Partial<RetroArticle> = {}): RetroArticle => ({
  id: "a1",
  title: "글",
  member_id: "m1",
  nickname: "하나",
  presentation_order: null,
  created_at: "2026-12-01T00:00:00Z",
  ...over,
});

Deno.test(
  "E22 서울 날짜 기준 오늘 확정된 온라인 투표 한 건만 모임으로 고른다",
  () => {
    const picked = pickMeeting([poll()], TODAY);
    assert(picked.kind === "ok");
    assertEquals(picked.retroSession, "2026-11");
    assertEquals(picked.meetingSession, "2026-12");
    assertEquals(picked.meetingDate, TODAY);
  },
);

Deno.test("E22 1월 모임은 전년도 12월 회고를 연다", () => {
  const picked = pickMeeting(
    [poll({ session: "2027-01", confirmed_date: "2027-01-09" })],
    "2027-01-09",
  );
  assert(picked.kind === "ok");
  assertEquals(picked.retroSession, "2026-12");
});

Deno.test("E22 열린 투표·다른 날짜·후보 없음은 모임이 없다", () => {
  assertEquals(pickMeeting([], TODAY).kind, "none");
  assertEquals(
    pickMeeting([poll({ status: "open", confirmed_date: null })], TODAY).kind,
    "none",
  );
  assertEquals(
    pickMeeting([poll({ confirmed_date: "2026-12-13" })], TODAY).kind,
    "none",
  );
  assertEquals(pickMeeting([poll({ status: "closed" })], TODAY).kind, "none");
});

Deno.test("E22 오프라인은 offline, 오늘 확정이 둘 이상이면 duplicate", () => {
  assertEquals(pickMeeting([poll({ type: "offline" })], TODAY).kind, "offline");
  assertEquals(
    pickMeeting([poll(), poll({ id: "poll-2" })], TODAY).kind,
    "duplicate",
  );
  assertEquals(
    pickMeeting([poll(), poll({ id: "poll-2", type: "offline" })], TODAY).kind,
    "duplicate",
  );
});

Deno.test("E22 회차가 YYYY-MM 이 아니거나 월이 틀리면 bad_session", () => {
  for (const session of [
    "",
    "2026-13",
    "2026-00",
    "12월",
    "2026-1",
    "x2026-12",
  ]) {
    assertEquals(pickMeeting([poll({ session })], TODAY).kind, "bad_session");
  }
  assertEquals(previousSession("2026-13"), null);
});

Deno.test("E22 서울 날짜는 UTC 가 아니라 Asia/Seoul 로 센다", () => {
  // UTC 12-11 16:00 = 서울 12-12 01:00
  assertEquals(seoulToday(new Date("2026-12-11T16:00:00Z")), "2026-12-12");
  assertEquals(seoulToday(new Date("2026-12-11T14:59:00Z")), "2026-12-11");
});

Deno.test(
  "E23 번호 큰 순 → 같은 번호·NULL 은 먼저 등록한 순 → 글 ID 순, NULL 은 번호 뒤",
  () => {
    const ordered = orderArticles([
      article({ id: "null-late", created_at: "2026-12-03T00:00:00Z" }),
      article({
        id: "n2-b",
        presentation_order: 2,
        created_at: "2026-12-02T00:00:00Z",
      }),
      article({
        id: "n5",
        presentation_order: 5,
        created_at: "2026-12-09T00:00:00Z",
      }),
      article({ id: "null-early", created_at: "2026-12-01T00:00:00Z" }),
      article({
        id: "n2-a",
        presentation_order: 2,
        created_at: "2026-12-02T00:00:00Z",
      }),
    ]);
    assertEquals(
      ordered.map((a) => a.id),
      ["n5", "n2-a", "n2-b", "null-early", "null-late"],
    );
  },
);

Deno.test("E23 같은 데이터는 입력 순서와 상관없이 같은 순서", () => {
  const items = [
    article({ id: "c", created_at: "2026-12-01T00:00:00Z" }),
    article({ id: "a", created_at: "2026-12-01T00:00:00Z" }),
    article({ id: "b", created_at: "2026-12-01T00:00:00Z" }),
  ];
  const first = orderArticles(items).map((a) => a.id);
  const second = orderArticles([...items].reverse()).map((a) => a.id);
  assertEquals(first, ["a", "b", "c"]);
  assertEquals(second, first);
});

const base = {
  meetingSession: "2026-12",
  meetingDate: TODAY,
  retroSession: "2026-11",
  question: null,
  siteUrl: SITE,
};

Deno.test(
  "E23 멤버당 한 순번에 글 링크를 모으고 최초 등장 순을 유지한다",
  () => {
    const { content } = buildRetroMessage({
      ...base,
      articles: [
        article({
          id: "x1",
          title: "첫째",
          member_id: "m1",
          nickname: "하나",
          presentation_order: 9,
        }),
        article({
          id: "y1",
          title: "둘째",
          member_id: "m2",
          nickname: "두리",
          presentation_order: 8,
        }),
        article({
          id: "x2",
          title: "셋째",
          member_id: "m1",
          nickname: "하나",
          presentation_order: 7,
        }),
      ],
    });
    const lines = content.split("\n");
    const first = lines.find((l) => l.startsWith("1. "))!;
    const second = lines.find((l) => l.startsWith("2. "))!;
    assertStringIncludes(first, "하나");
    assertStringIncludes(first, `${SITE}/articles/x1`);
    assertStringIncludes(first, `${SITE}/articles/x2`);
    assertStringIncludes(second, "두리");
    assertFalse(lines.some((l) => l.startsWith("3. ")));
  },
);

Deno.test(
  "E23 글 쓴 사람만 싣고 글 안 쓴 사람 안내(구두 발표 등)는 쓰지 않는다",
  () => {
    const { content } = buildRetroMessage({
      ...base,
      articles: [article({ nickname: "하나" })],
    });
    assertStringIncludes(content, "하나");
    assertFalse(content.includes("구두"));
    assertFalse(content.includes("글이 없는 멤버"));
  },
);

Deno.test("E23 글이 하나도 없으면 빈 상태와 회차 링크만 게시한다", () => {
  const { content } = buildRetroMessage({ ...base, articles: [] });
  assertStringIncludes(content, "아직 올라온 글이 없어요");
  assertFalse(content.includes("구두"));
  assertStringIncludes(content, `${SITE}/2026/12`);
  assertFalse(/^1\. /m.test(content));
});

Deno.test("E23 회차 링크는 모임 달의 /YYYY/MM, 글 링크는 /articles/:id", () => {
  const { content } = buildRetroMessage({
    ...base,
    meetingSession: "2027-01",
    retroSession: "2026-12",
    articles: [article({ id: "abc" })],
  });
  assertStringIncludes(content, `${SITE}/2027/01`);
  assertStringIncludes(content, `${SITE}/articles/abc`);
});

Deno.test("E23 승인된 공통 질문이 있을 때만 질문을 싣는다", () => {
  const withQuestion = buildRetroMessage({
    ...base,
    question: "요즘 자주 여는 앱은?",
    articles: [article()],
  });
  assertStringIncludes(withQuestion.content, "요즘 자주 여는 앱은?");
  const without = buildRetroMessage({ ...base, articles: [article()] });
  assertFalse(without.content.includes("공통 질문"));
});

Deno.test("E24 사용자 값의 마크다운·멘션·링크 서식을 이스케이프한다", () => {
  const { content, allowedMentions } = buildRetroMessage({
    ...base,
    question: "**굵게** <@123> [x](http://evil.test)",
    articles: [
      article({
        title: "](http://evil.test) @everyone `코드` *강조* <#1>",
        nickname: "[닉](http://evil.test)",
      }),
    ],
  });
  assertFalse(content.includes("](http://evil.test)"));
  // 이스케이프하지 않은 멘션·채널 서식(`<@`, `<#`)이 남아 있지 않다
  assertFalse(/(^|[^\\])<[@#]/.test(content));
  assertFalse(content.includes("**굵게**"));
  assertStringIncludes(content, "\\*강조\\*");
  assertEquals(allowedMentions, { parse: [] });
});

Deno.test("E24 제목의 줄바꿈은 공백 하나로 접는다", () => {
  const { content } = buildRetroMessage({
    ...base,
    articles: [article({ title: "한 줄\n- 가짜 목록\n# 가짜 제목" })],
  });
  const lines = content.split("\n");
  assertFalse(lines.some((l) => l.startsWith("- 가짜")));
  assertFalse(lines.some((l) => l.startsWith("# 가짜")));
});

Deno.test(
  "E24 긴 목록은 완결된 항목 단위로 줄이고 남은 수와 회차 링크를 둔다",
  () => {
    const articles = Array.from({ length: 80 }, (_, i) =>
      article({
        id: `id-${i}`,
        title: `발표 제목 ${i} ${"가".repeat(40)}`,
        member_id: `m${i}`,
        nickname: `멤버${i}`,
        presentation_order: 100 - i,
      }),
    );
    const { content } = buildRetroMessage({ ...base, articles });
    assert(content.length <= 2000, `길이 ${content.length}`);
    const shown = content.split("\n").filter((l) => /^\d+\. /.test(l));
    assert(shown.length > 0 && shown.length < 80);
    // 항목이 중간에 잘리지 않았다: 보인 항목은 모두 링크까지 완결
    for (const line of shown) assertStringIncludes(line, "/articles/id-");
    assertStringIncludes(content, `외 ${80 - shown.length}명`);
    assertStringIncludes(content, `${SITE}/2026/12`);
  },
);

Deno.test("E24 한 멤버에게 글이 아주 많아도 한 줄이 길어지지 않는다", () => {
  const articles = Array.from({ length: 40 }, (_, i) =>
    article({ id: `id-${i}`, title: `제목 ${i} ${"나".repeat(60)}` }),
  );
  const { content } = buildRetroMessage({ ...base, articles });
  assert(content.length <= 2000);
  const line = content.split("\n").find((l) => l.startsWith("1. "))!;
  assert(line.length <= 500, `한 줄 ${line.length}`);
  assertStringIncludes(line, "외 ");
});
