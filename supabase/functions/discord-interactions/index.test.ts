// discord-interactions 진입점 테스트 (#146). E1~E8
//
// index.ts 를 그대로 불러와 Deno.serve 에 넘긴 핸들러를 가로챈다. 공개키는 테스트에서 만든 Ed25519 키쌍이고,
// Supabase·GitHub·디스코드 호출은 가짜 fetch 가 받는다 (_shared/testing.ts)

import {
  assert,
  assertEquals,
  assertFalse,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import {
  captureServeHandler,
  installFakeFetch,
  jsonResponse,
  type RecordedCall,
} from "../_shared/testing.ts";

const SUPABASE_URL = "http://supabase.test";
const GUILD_ID = "guild-1";
const CHANNEL_ID = "voice-chat-1";
const USER_ID = "user-1";
const ROLE_ID = "role-dev";
const APP_ID = "app-1";
const INTERACTION_TOKEN = "interaction-token-secret";

const keys = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, [
  "sign",
  "verify",
])) as CryptoKeyPair;
const otherKeys = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, [
  "sign",
  "verify",
])) as CryptoKeyPair;

const toHex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");

Deno.env.set(
  "DISCORD_PUBLIC_KEY",
  toHex(await crypto.subtle.exportKey("raw", keys.publicKey)),
);
Deno.env.set("SUPABASE_URL", SUPABASE_URL);
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-test");
Deno.env.set("DISCORD_GUILD_ID", GUILD_ID);
Deno.env.set("DISCORD_EVENT_VOICE_CHANNEL_ID", CHANNEL_ID);
Deno.env.set("DISCORD_DEVELOPER_ROLE_ID", ROLE_ID);
Deno.env.set("DISCORD_BOT_TOKEN", "bot-token-test");
Deno.env.set("GITHUB_INVITE_TOKEN", "github-token-test");

// /기여 는 응답 뒤의 일을 EdgeRuntime.waitUntil 에 맡긴다. 테스트에서는 모아 두고 기다린다
const pending: Promise<unknown>[] = [];
Object.assign(globalThis, {
  EdgeRuntime: { waitUntil: (p: Promise<unknown>) => pending.push(p) },
});

const handle = await captureServeHandler(() => import("./index.ts"));

const now = () => String(Math.floor(Date.now() / 1000));

async function signed(
  body: unknown,
  opts: { key?: CryptoKey; timestamp?: string; tamper?: boolean } = {},
): Promise<Request> {
  const raw = JSON.stringify(body);
  const timestamp = opts.timestamp ?? now();
  const signature = await crypto.subtle.sign(
    "Ed25519",
    opts.key ?? keys.privateKey,
    new TextEncoder().encode(timestamp + raw),
  );
  return new Request("http://localhost/discord-interactions", {
    method: "POST",
    headers: {
      "x-signature-ed25519": toHex(signature),
      "x-signature-timestamp": timestamp,
    },
    body: opts.tamper ? raw.replace("}", ',"x":1}') : raw,
  });
}

const PING = { type: 1 };
const command = (name: string, github?: string) => ({
  type: 2,
  id: "interaction-1",
  application_id: APP_ID,
  token: INTERACTION_TOKEN,
  guild_id: GUILD_ID,
  member: { user: { id: USER_ID }, roles: [] },
  data: {
    name,
    options: github === undefined ? [] : [{ name: "github", value: github }],
  },
});

/** 응답 본문과 그동안의 외부 호출을 함께 돌려준다 */
async function call(
  req: Request,
  route: (c: RecordedCall) => Response | undefined = () => undefined,
) {
  const fake = installFakeFetch(route);
  try {
    const res = await handle(req);
    await Promise.all(pending.splice(0));
    const body = await res.json();
    return { res, body, calls: fake.calls, unexpected: fake.unexpected };
  } finally {
    fake.restore();
  }
}

Deno.test("E1 서명 헤더가 없으면 본문을 읽지 않고 401", async () => {
  const variants: Record<string, string>[] = [
    {},
    { "x-signature-timestamp": now() },
    { "x-signature-ed25519": "ab".repeat(64) },
  ];
  for (const headers of variants) {
    const req = new Request("http://localhost/discord-interactions", {
      method: "POST",
      headers,
      body: JSON.stringify(PING),
    });
    const { res, body, calls } = await call(req);
    assertEquals(res.status, 401);
    assertEquals(body.error_code, "UNAUTHENTICATED");
    assertEquals(calls.length, 0);
  }
});

Deno.test("E2 서명이 틀리면 401이고 커맨드를 실행하지 않는다", async () => {
  const cases = [
    await signed(PING, { key: otherKeys.privateKey }),
    await signed(PING, { tamper: true }),
    await signed(command("기여", "octocat"), { key: otherKeys.privateKey }),
  ];
  for (const req of cases) {
    const { res, body, calls } = await call(req);
    assertEquals(res.status, 401);
    assertEquals(body.error_code, "UNAUTHENTICATED");
    assertEquals(calls.length, 0);
  }
});

Deno.test("E3 서명 시각이 5분 넘게 차이 나면 401", async () => {
  const skewed = String(Math.floor(Date.now() / 1000) - 301);
  const { res } = await call(await signed(PING, { timestamp: skewed }));
  assertEquals(res.status, 401);

  const future = String(Math.floor(Date.now() / 1000) + 301);
  assertEquals(
    (await call(await signed(PING, { timestamp: future }))).res.status,
    401,
  );
});

Deno.test("E4 공개키가 없거나 형식이 틀리면 모든 요청을 거절한다", async () => {
  const saved = Deno.env.get("DISCORD_PUBLIC_KEY")!;
  try {
    // 공개키는 isolate 에서 한 번만 읽으므로, 쿼리를 붙여 모듈을 새로 불러온다
    // (문자열 그대로 써야 --allow-read 없이 불러올 수 있다)
    const variants: [string, () => Promise<unknown>][] = [
      ["", () => import("./index.ts?key=empty")],
      ["zz".repeat(32), () => import("./index.ts?key=not-hex")],
      [saved.slice(2), () => import("./index.ts?key=short")],
    ];
    for (const [bad, load] of variants) {
      Deno.env.set("DISCORD_PUBLIC_KEY", bad);
      const misconfigured = await captureServeHandler(load);
      const fake = installFakeFetch(() => undefined);
      try {
        const res = await misconfigured(await signed(PING));
        assertEquals(res.status, 500);
        assertEquals((await res.json()).error_code, "MISCONFIGURED");
        assertEquals(fake.calls.length, 0);
      } finally {
        fake.restore();
      }
    }
  } finally {
    Deno.env.set("DISCORD_PUBLIC_KEY", saved);
  }
});

Deno.test("E5 올바른 서명의 PING에는 PONG", async () => {
  const { res, body, calls } = await call(await signed(PING));
  assertEquals(res.status, 200);
  assertEquals(body, { type: 1 });
  assertEquals(calls.length, 0);
});

Deno.test("E6 모르는 커맨드는 외부 호출 없이 본인에게만 안내", async () => {
  const { res, body, calls } = await call(await signed(command("없는커맨드")));
  assertEquals(res.status, 200);
  assertEquals(body.type, 4);
  assertEquals(body.data.flags, 64);
  assertEquals(body.data.content, "모르는 커맨드예요.");
  assertEquals(calls.length, 0);
});

/** checkin_members 조회. member 가 null 이면 연결되지 않은 사람 */
function supabaseRoute(member: { id: string } | null) {
  return (c: RecordedCall) => {
    if (!c.url.startsWith(SUPABASE_URL)) return undefined;
    const url = new URL(c.url);
    if (c.method === "GET" && url.pathname === "/rest/v1/checkin_members") {
      return member ? jsonResponse(200, member) : jsonResponse(200, null);
    }
    if (
      c.method === "POST" &&
      url.pathname === "/rest/v1/checkin_contributor_grants"
    ) {
      return jsonResponse(201, null);
    }
    return undefined;
  };
}

Deno.test(
  "E7 /기여: 디스코드를 연결하지 않은 사람은 안내만 받고 초대·역할 호출이 없다",
  async () => {
    const { body, calls, unexpected } = await call(
      await signed(command("기여", "octocat")),
      supabaseRoute(null),
    );
    assertEquals(body.type, 4);
    assertStringIncludes(body.data.content, "연결되지 않았어요");
    assertEquals(unexpected, []);
    assert(calls.every((c) => c.url.startsWith(SUPABASE_URL)));
  },
);

Deno.test("E7 /기여: 아이디 형식이 틀리면 DB도 조회하지 않는다", async () => {
  const { body, calls } = await call(
    await signed(command("기여", "-bad--id-")),
  );
  assertStringIncludes(body.data.content, "GitHub 아이디 형식이 아니에요");
  assertEquals(calls.length, 0);
});

Deno.test(
  "E8 /기여: 연결된 멤버는 생각 중 응답 뒤에 초대·역할·후속 메시지를 받는다",
  async () => {
    const supabase = supabaseRoute({ id: "member-1" });
    const { res, body, calls, unexpected } = await call(
      await signed(command("기여", "octocat")),
      (c) => {
        const url = new URL(c.url);
        if (url.host === "api.github.com") {
          if (url.pathname.endsWith("/collaborators/octocat")) {
            return c.method === "GET"
              ? jsonResponse(404, { message: "Not Found" })
              : jsonResponse(201, { id: 1 });
          }
          if (url.pathname.endsWith("/invitations")) {
            return jsonResponse(200, []);
          }
        }
        if (url.host === "discord.com") {
          if (
            c.method === "PUT" &&
            url.pathname.endsWith(`/roles/${ROLE_ID}`)
          ) {
            return new Response(null, { status: 204 });
          }
          if (c.method === "PATCH") return jsonResponse(200, { id: "m1" });
        }
        return supabase(c);
      },
    );

    assertEquals(res.status, 200);
    assertEquals(body, { type: 5, data: { flags: 64 } });
    assertEquals(unexpected, []);
    assertFalse(JSON.stringify(body).includes(INTERACTION_TOKEN));

    const invite = calls.find(
      (c) => c.method === "PUT" && c.url.includes("api.github.com"),
    );
    assert(invite, "GitHub 초대 요청이 없다");
    assertEquals(
      invite.headers.get("authorization"),
      "Bearer github-token-test",
    );

    const role = calls.find(
      (c) => c.method === "PUT" && c.url.includes("discord.com"),
    );
    assert(role, "역할 부여 요청이 없다");

    const grant = calls.find((c) =>
      c.url.endsWith("/rest/v1/checkin_contributor_grants"),
    );
    assert(grant, "기록이 없다");
    assertEquals(JSON.parse(grant.body).github_status, "invited");
    assertEquals(JSON.parse(grant.body).role_status, "granted");

    const followUp = calls.find((c) => c.method === "PATCH");
    assert(followUp, "후속 메시지가 없다");
    assertStringIncludes(
      followUp.url,
      `/webhooks/${APP_ID}/${INTERACTION_TOKEN}/messages/@original`,
    );
    const message = JSON.parse(followUp.body);
    assertStringIncludes(message.content, "GitHub 초대를 보냈어요");
    assertStringIncludes(message.content, "역할을 드렸어요");
    assertEquals(message.allowed_mentions, { parse: [] });
  },
);

// ---- /회고시작 (#217) E21~E24 ----

// 관리자 여부는 보지 않는다. is_admin 이 있어도 없어도 같다
const LINKED_MEMBER = {
  id: "11111111-1111-4111-8111-111111111111",
};

interface RetroWorld {
  member?: { id: string } | null;
  email?: string | null;
  allowed?: boolean;
  polls?: unknown[];
  articles?: unknown[];
  question?: string | null;
  // 실패 주입
  failArticles?: boolean;
  failFollowUp?: boolean;
}

const TODAY_SEOUL = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
}).format(new Date());

const todayPoll = (over: Record<string, unknown> = {}) => ({
  id: "poll-1",
  type: "online",
  status: "confirmed",
  session: "2026-12",
  confirmed_date: TODAY_SEOUL,
  ...over,
});

const retroArticle = (over: Record<string, unknown> = {}) => ({
  id: "art-1",
  title: "11월 회고",
  member_id: "m1",
  presentation_order: null,
  created_at: "2026-11-20T00:00:00Z",
  checkin_members: { nickname: "하나" },
  ...over,
});

const retroCommand = (over: Record<string, unknown> = {}) => ({
  ...command("회고시작"),
  channel_id: CHANNEL_ID,
  ...over,
});

function retroRoute(world: RetroWorld) {
  const w: Required<Omit<RetroWorld, "failArticles" | "failFollowUp">> = {
    member: LINKED_MEMBER,
    email: "admin@example.test",
    allowed: true,
    polls: [todayPoll()],
    articles: [retroArticle()],
    question: null,
    ...world,
  };
  return (c: RecordedCall) => {
    const url = new URL(c.url);
    if (c.url.startsWith(SUPABASE_URL)) {
      if (url.pathname === "/rest/v1/checkin_members") {
        return jsonResponse(200, w.member);
      }
      if (url.pathname.startsWith("/auth/v1/admin/users/")) {
        return w.email === null
          ? jsonResponse(404, { message: "not found" })
          : jsonResponse(200, { id: w.member?.id, email: w.email });
      }
      if (url.pathname === "/rest/v1/checkin_allowed_members") {
        return jsonResponse(200, w.allowed ? { email: w.email } : null);
      }
      if (url.pathname === "/rest/v1/checkin_vote_polls") {
        return jsonResponse(200, w.polls);
      }
      if (url.pathname === "/rest/v1/checkin_retrospectives") {
        return world.failArticles
          ? jsonResponse(500, { message: "boom" })
          : jsonResponse(200, w.articles);
      }
      if (url.pathname === "/rest/v1/checkin_session_questions") {
        return jsonResponse(
          200,
          w.question === null ? null : { question: w.question },
        );
      }
      return undefined;
    }
    if (url.host === "discord.com") {
      if (c.method === "PATCH") return jsonResponse(200, { id: "m1" });
      if (c.method === "POST") {
        return world.failFollowUp
          ? jsonResponse(500, { message: "boom" })
          : jsonResponse(200, { id: "m2" });
      }
    }
    return undefined;
  };
}

const originalUrl = `/webhooks/${APP_ID}/${INTERACTION_TOKEN}/messages/@original`;
const followUpUrl = `/webhooks/${APP_ID}/${INTERACTION_TOKEN}`;
const patches = (calls: RecordedCall[]) =>
  calls.filter((c) => c.method === "PATCH");
const publicPosts = (calls: RecordedCall[]) =>
  calls.filter((c) => c.method === "POST" && c.url.includes("discord.com"));

/** 실행자에게만 간 안내인지: 공개 후속 메시지 없이 원래 응답만 고쳤다 */
function assertPrivateGuidance(
  calls: RecordedCall[],
  unexpected: RecordedCall[],
  includes: string,
) {
  assertEquals(unexpected, []);
  assertEquals(publicPosts(calls), []);
  const edits = patches(calls);
  assertEquals(edits.length, 1);
  assertStringIncludes(edits[0].url, originalUrl);
  assertStringIncludes(JSON.parse(edits[0].body).content, includes);
}

Deno.test(
  "E21 /회고시작 정의: 옵션 없는 길드 명령이고 /기여도 그대로 있다",
  async () => {
    const { COMMAND_DEFINITIONS } = await import("./commands/definitions.ts");
    const retro = COMMAND_DEFINITIONS.find((d) => d.name === "회고시작");
    assert(retro, "회고시작 정의가 없다");
    assertEquals("options" in retro ? retro.options : undefined, undefined);
    assertEquals(retro.contexts, [0]);
    assert(COMMAND_DEFINITIONS.some((d) => d.name === "기여"));
  },
);

Deno.test(
  "E21 다른 서버·DM·다른 채널·설정 누락이면 DB도 보지 않고 본인에게만 안내",
  async () => {
    const cases: [string, Record<string, unknown>][] = [
      ["다른 서버", { guild_id: "other-guild" }],
      ["DM", { guild_id: undefined }],
      ["다른 채널", { channel_id: "other-channel" }],
      ["채널 없음", { channel_id: undefined }],
    ];
    for (const [label, over] of cases) {
      const { res, body, calls } = await call(
        await signed(retroCommand(over)),
        retroRoute({}),
      );
      assertEquals(res.status, 200, label);
      assertEquals(body.type, 4, label);
      assertEquals(body.data.flags, 64, label);
      assertEquals(calls.length, 0, label);
    }

    const saved = Deno.env.get("DISCORD_EVENT_VOICE_CHANNEL_ID")!;
    Deno.env.delete("DISCORD_EVENT_VOICE_CHANNEL_ID");
    try {
      const { body, calls } = await call(
        await signed(retroCommand()),
        retroRoute({}),
      );
      assertEquals(body.type, 4);
      assertEquals(body.data.flags, 64);
      assertEquals(calls.length, 0);
    } finally {
      Deno.env.set("DISCORD_EVENT_VOICE_CHANNEL_ID", saved);
    }
  },
);

Deno.test(
  "E21 미연결·화이트리스트에서 빠진 멤버·이메일 조회 실패는 본인에게만 안내하고 회고 정보를 조회하지 않는다",
  async () => {
    const worlds: [string, RetroWorld, string][] = [
      ["미연결", { member: null }, "연결되지 않았어요"],
      ["화이트리스트 밖 멤버", { allowed: false }, "멤버만"],
      ["이메일 조회 실패", { email: null }, "확인할 수 없어요"],
    ];
    for (const [label, world, includes] of worlds) {
      const { res, body, calls, unexpected } = await call(
        await signed(retroCommand()),
        retroRoute(world),
      );
      assertEquals(body, { type: 5, data: { flags: 64 } }, label);
      assertEquals(res.status, 200, label);
      assertPrivateGuidance(calls, unexpected, includes);
      assertFalse(
        calls.some(
          (c) =>
            c.url.includes("checkin_retrospectives") ||
            c.url.includes("checkin_vote_polls") ||
            c.url.includes("checkin_session_questions"),
        ),
        `${label}: 회고 정보를 조회했다`,
      );
    }
  },
);

Deno.test(
  "E21 관리자가 아닌 연결된 멤버도 실행하면 공개 후속 메시지가 올라간다",
  async () => {
    const calls = await call(
      await signed(retroCommand()),
      retroRoute({
        member: { id: "22222222-2222-4222-8222-222222222222" },
        articles: [retroArticle({ id: "a1", title: "첫 글" })],
      }),
    );
    assertEquals(calls.unexpected, []);
    const posts = publicPosts(calls.calls);
    assertEquals(posts.length, 1);
    assertStringIncludes(JSON.parse(posts[0].body).content, "/articles/a1");
    // 권한을 관리자 여부로 가르지 않으니 is_admin 열도 읽지 않는다
    const memberCall = calls.calls.find((c) =>
      c.url.includes("/rest/v1/checkin_members"),
    )!;
    assertFalse(
      (new URL(memberCall.url).searchParams.get("select") ?? "").includes(
        "is_admin",
      ),
    );
  },
);

Deno.test(
  "E23 글 안 쓴 사람 안내 없이 글 쓴 사람의 순서·링크만 올라간다",
  async () => {
    const { calls } = await call(await signed(retroCommand()), retroRoute({}));
    const content = JSON.parse(publicPosts(calls)[0].body).content as string;
    assertFalse(content.includes("구두"));
    assertFalse(content.includes("글이 없는 멤버"));
  },
);

Deno.test(
  "E22 오늘 확정된 온라인 모임이 아니면 공개 메시지 없이 본인에게만 안내",
  async () => {
    const worlds: [string, RetroWorld, string][] = [
      ["후보 없음", { polls: [] }, "오늘"],
      ["오프라인", { polls: [todayPoll({ type: "offline" })] }, "온라인"],
      [
        "중복 확정",
        { polls: [todayPoll(), todayPoll({ id: "poll-2" })] },
        "둘 이상",
      ],
      ["잘못된 회차", { polls: [todayPoll({ session: "2026-13" })] }, "회차"],
      [
        "다른 날짜",
        { polls: [todayPoll({ confirmed_date: "2000-01-01" })] },
        "오늘",
      ],
    ];
    for (const [label, world, includes] of worlds) {
      const { calls, unexpected } = await call(
        await signed(retroCommand()),
        retroRoute(world),
      );
      assertPrivateGuidance(calls, unexpected, includes);
      assertFalse(
        calls.some((c) => c.url.includes("checkin_retrospectives")),
        `${label}: 글을 조회했다`,
      );
    }
  },
);

Deno.test(
  "E22·E23 한 달 전 회차의 글만 조회하고 그 회차의 승인된 질문만 본다",
  async () => {
    const { calls } = await call(
      await signed(retroCommand()),
      retroRoute({
        polls: [todayPoll({ session: "2027-01", confirmed_date: TODAY_SEOUL })],
      }),
    );
    const articlesCall = calls.find((c) =>
      c.url.includes("/rest/v1/checkin_retrospectives"),
    );
    assert(articlesCall);
    assertStringIncludes(articlesCall.url, "session=eq.2026-12");
    const questionCall = calls.find((c) =>
      c.url.includes("/rest/v1/checkin_session_questions"),
    );
    assert(questionCall);
    assertStringIncludes(questionCall.url, "session=eq.2026-12");
    assertStringIncludes(questionCall.url, "status=eq.approved");
  },
);

Deno.test(
  "E23·E24 성공: 비공개로 접수 → 원래 응답 갱신 → 공개 후속 메시지 순서",
  async () => {
    const { res, body, calls, unexpected } = await call(
      await signed(retroCommand()),
      retroRoute({
        articles: [
          retroArticle({ id: "a1", title: "첫 글", presentation_order: 2 }),
          retroArticle({
            id: "a2",
            title: "둘째",
            member_id: "m2",
            presentation_order: 1,
            checkin_members: { nickname: "두리" },
          }),
        ],
        question: "요즘 자주 여는 앱은?",
      }),
    );
    assertEquals(res.status, 200);
    assertEquals(body, { type: 5, data: { flags: 64 } });
    assertEquals(unexpected, []);
    assertFalse(JSON.stringify(body).includes(INTERACTION_TOKEN));

    const discord = calls.filter((c) => c.url.includes("discord.com"));
    assertEquals(
      discord.map((c) => c.method),
      ["PATCH", "POST"],
    );
    assertStringIncludes(discord[0].url, originalUrl);
    assertStringIncludes(discord[1].url, followUpUrl);
    assertFalse(discord[1].url.includes("messages/@original"));

    const message = JSON.parse(discord[1].body);
    // 공개: ephemeral 플래그가 없다(64 비트). 링크 미리보기는 끈다(4)
    assertEquals(message.flags & 64, 0);
    assertEquals(message.flags & 4, 4);
    assertEquals(message.allowed_mentions, { parse: [] });
    assertStringIncludes(message.content, "하나");
    assertStringIncludes(message.content, "/articles/a1");
    assertStringIncludes(message.content, "두리");
    assertStringIncludes(message.content, "요즘 자주 여는 앱은?");
    assert(
      message.content.indexOf("/articles/a1") <
        message.content.indexOf("/articles/a2"),
    );
  },
);

Deno.test(
  "E24 성공 메시지와 조회는 글 본문·이메일·토큰을 쓰지 않는다",
  async () => {
    const { calls } = await call(await signed(retroCommand()), retroRoute({}));
    const articlesCall = calls.find((c) =>
      c.url.includes("/rest/v1/checkin_retrospectives"),
    )!;
    const select = new URL(articlesCall.url).searchParams.get("select") ?? "";
    for (const column of ["content_markdown", "content_html", "email"]) {
      assertFalse(select.includes(column), `${column} 을 조회했다`);
    }
    const post = publicPosts(calls)[0];
    assert(post);
    for (const secret of [
      INTERACTION_TOKEN,
      "admin@example.test",
      "bot-token",
    ]) {
      assertFalse(post.body.includes(secret), `${secret} 노출`);
    }
    // 공개 게시는 후속 메시지 URL 하나뿐이고, 채널 id 로 직접 쓰지 않는다
    assertFalse(calls.some((c) => c.url.includes(`/channels/${CHANNEL_ID}`)));
  },
);

Deno.test("E24 조회가 실패하면 공개 메시지 없이 본인에게만 안내", async () => {
  const { calls, unexpected } = await call(
    await signed(retroCommand()),
    retroRoute({ failArticles: true }),
  );
  assertPrivateGuidance(calls, unexpected, "다시 시도");
});

Deno.test(
  "E24 공개 후속 메시지를 못 올리면 원래 응답에서 실행자에게만 알린다",
  async () => {
    const { calls, unexpected } = await call(
      await signed(retroCommand()),
      retroRoute({ failFollowUp: true }),
    );
    assertEquals(unexpected, []);
    const edits = patches(calls);
    assertEquals(edits.length, 2);
    const last = JSON.parse(edits[1].body).content;
    assertStringIncludes(last, "올리지 못했어요");
    assertStringIncludes(edits[1].url, originalUrl);
  },
);
