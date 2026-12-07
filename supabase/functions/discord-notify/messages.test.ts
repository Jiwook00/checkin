// 디스코드 알림 메시지 조립 테스트 (#146). E12~E14
//
// 메시지 조립은 순수 함수라 그대로 부르고, 발송(sendWebhook·sendDm)은 가짜 fetch 가 받는다

import {
  assert,
  assertEquals,
  assertFalse,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { sendDm } from "../_shared/discord/dm.ts";
import { sendWebhook } from "../_shared/discord/webhook.ts";
import { installFakeFetch, jsonResponse } from "../_shared/testing.ts";
import { commentDmPayload } from "./comment.ts";
import {
  formatDate,
  type PollRow,
  voteConfirmedPayload,
  voteDeadlineSoonPayload,
  voteOpenedPayload,
} from "./vote.ts";

const SITE = "https://site.test";

const poll: PollRow = {
  id: "poll-1",
  type: "offline",
  status: "open",
  month: 11,
  location: "성수",
  date_from: "2026-11-07",
  date_to: "2026-11-15",
  dates: null,
  vote_deadline: "2026-11-05",
  confirmed_date: null,
  confirmed_time: null,
};

Deno.test("E12 날짜는 'n월 n일(요일)'로 쓴다", () => {
  assertEquals(formatDate("2026-11-14"), "11월 14일(토)");
  assertEquals(formatDate("2026-12-01"), "12월 1일(화)");
});

Deno.test(
  "E12 투표 열림: 같은 달이면 뒤 날짜의 월을 빼고, 방식·마감을 함께 쓴다",
  () => {
    const embed = voteOpenedPayload(poll, SITE).embeds![0];
    assertEquals(embed.title, "11월 회고 일정 투표가 열렸어요");
    assertEquals(embed.url, `${SITE}/vote`);
    assertEquals(embed.fields, [
      { name: "후보 날짜", value: "11월 7일(토) ~ 15일(일)" },
      { name: "방식", value: "오프라인 · 성수", inline: true },
      { name: "마감", value: "11월 5일(목)까지", inline: true },
    ]);

    const picked = voteOpenedPayload(
      {
        ...poll,
        type: "online",
        vote_deadline: null,
        dates: ["2026-11-28", "2026-11-29", "2026-12-05"],
      },
      SITE,
    ).embeds![0];
    assertEquals(picked.fields, [
      {
        name: "후보 날짜",
        value: "11월 28일(토) · 29일(일) · 12월 5일(토)",
      },
      { name: "방식", value: "온라인", inline: true },
    ]);
  },
);

Deno.test("E12 마감 전날: 남은 인원 수만 쓰고 이름은 쓰지 않는다", () => {
  const embed = voteDeadlineSoonPayload(
    { ...poll, vote_deadline: "2026-11-05" },
    3,
    SITE,
  ).embeds![0];
  assertEquals(embed.title, "11월 회고 일정 투표가 내일 마감돼요");
  assertEquals(
    embed.description,
    "아직 3명 남았어요. 11월 5일(목)까지 투표해주세요.",
  );
});

Deno.test("E12 확정: 날짜·시간·방식만 쓰고 회의 링크는 넣지 않는다", () => {
  const confirmed = {
    ...poll,
    status: "confirmed" as const,
    confirmed_date: "2026-11-14",
    confirmed_time: "14:00",
  };
  const payload = voteConfirmedPayload(confirmed, SITE);
  assertEquals(payload.embeds![0].fields, [
    { name: "날짜", value: "11월 14일(토)", inline: true },
    { name: "시간", value: "14:00", inline: true },
    { name: "방식", value: "오프라인 · 성수", inline: true },
  ]);
  assertFalse(JSON.stringify(payload).includes("meet"));

  const noTime = voteConfirmedPayload(
    { ...confirmed, confirmed_time: null },
    SITE,
  );
  assertEquals(
    noTime.embeds![0].fields!.map((f) => f.name),
    ["날짜", "방식"],
  );
});

const comment = {
  id: "c1",
  body: "  좋은 글 잘 읽었어요  ",
  created_at: "2026-11-20T10:00:00Z",
  member_id: "m2",
  retrospective_id: "r1",
};
const retro = { id: "r1", title: "11월 회고", member_id: "m1" };
const commenter = {
  id: "m2",
  nickname: "갈피",
  avatar_url: "https://cdn.test/a.png",
  discord_user_id: "d2",
  notify_comment_dm: true,
  notify_comment_participant_dm: true,
};

Deno.test(
  "E13 댓글 DM: 누가·어떤 댓글·어느 글 순서로 쓰고 받는 이유를 구분한다",
  () => {
    const author = commentDmPayload(comment, retro, commenter, "author", SITE)
      .embeds![0];
    assertEquals(author.author, {
      name: "갈피님이 댓글을 남겼어요",
      url: `${SITE}/articles/r1`,
      icon_url: "https://cdn.test/a.png",
    });
    assertEquals(
      author.description,
      `좋은 글 잘 읽었어요\n\n[11월 회고](${SITE}/articles/r1)`,
    );
    assertEquals(author.timestamp, comment.created_at);

    const participant = commentDmPayload(
      comment,
      retro,
      null,
      "participant",
      SITE,
    ).embeds![0];
    assertEquals(
      participant.author?.name,
      "멤버님이 댓글 단 글에 새 댓글을 남겼어요",
    );
    assertFalse("icon_url" in participant.author!);
  },
);

Deno.test(
  "E13 댓글 DM: 본문은 200자로 자르고 제목의 링크 문법을 이스케이프한다",
  () => {
    const long = commentDmPayload(
      { ...comment, body: "가".repeat(250) },
      { ...retro, title: "[링크](javascript:x) *굵게*" },
      { ...commenter, avatar_url: "http://insecure.test/a.png" },
      "author",
      SITE,
    ).embeds![0];
    const [text, link] = long.description!.split("\n\n");
    assertEquals(Array.from(text).length, 200);
    assert(text.endsWith("…"));
    assertEquals(
      link,
      `[\\[링크\\]\\(javascript:x\\) \\*굵게\\*](${SITE}/articles/r1)`,
    );
    assertFalse("icon_url" in long.author!);
  },
);

Deno.test(
  "E14 채널 웹훅: 멘션을 막아 보내고, 디스코드 웹훅 주소가 아니면 보내지 않는다",
  async () => {
    const fake = installFakeFetch((c) =>
      c.url.startsWith("https://discord.com/api/webhooks/")
        ? jsonResponse(200, { id: "msg-1" })
        : undefined,
    );
    try {
      Deno.env.set(
        "DISCORD_WEBHOOK_ANNOUNCE",
        "https://discord.com/api/webhooks/1/secret",
      );
      const sent = await sendWebhook("announce", {
        content: "@everyone 투표가 열렸어요",
      });
      assertEquals(sent, { ok: true, messageId: "msg-1" });
      assertStringIncludes(fake.calls[0].url, "wait=true");
      assertEquals(JSON.parse(fake.calls[0].body).allowed_mentions, {
        parse: [],
      });

      Deno.env.set("DISCORD_WEBHOOK_RETRO", "https://evil.test/api/webhooks/1");
      assertEquals(await sendWebhook("retro", { content: "x" }), {
        ok: false,
        error: "invalid_webhook",
      });
      Deno.env.delete("DISCORD_WEBHOOK_RETRO");
      assertEquals(await sendWebhook("retro", { content: "x" }), {
        ok: false,
        error: "missing_webhook",
      });
      assertEquals(fake.calls.length, 1);
      assertEquals(fake.unexpected, []);
    } finally {
      fake.restore();
      Deno.env.delete("DISCORD_WEBHOOK_ANNOUNCE");
    }
  },
);

Deno.test(
  "E14 봇 DM: 멘션을 막아 보내고, DM을 꺼 둔 사람은 dm_closed",
  async () => {
    Deno.env.set("DISCORD_BOT_TOKEN", "bot-token-test");
    let closed = false;
    const fake = installFakeFetch((c) => {
      if (c.url === "https://discord.com/api/v10/users/@me/channels") {
        return jsonResponse(200, { id: "dm-1" });
      }
      if (c.url === "https://discord.com/api/v10/channels/dm-1/messages") {
        return closed
          ? jsonResponse(403, { code: 50007 })
          : jsonResponse(200, { id: "msg-2" });
      }
      return undefined;
    });
    try {
      const sent = await sendDm("d2", { content: "@everyone 새 댓글" });
      assertEquals(sent, { ok: true, messageId: "msg-2" });
      assertEquals(
        fake.calls[0].headers.get("authorization"),
        "Bot bot-token-test",
      );
      assertEquals(JSON.parse(fake.calls[1].body).allowed_mentions, {
        parse: [],
      });

      closed = true;
      assertEquals(await sendDm("d2", { content: "x" }), {
        ok: false,
        error: "dm_closed",
      });
      assertEquals(fake.unexpected, []);
    } finally {
      fake.restore();
      Deno.env.delete("DISCORD_BOT_TOKEN");
    }
  },
);
