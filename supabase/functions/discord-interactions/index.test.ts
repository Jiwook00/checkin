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
          if (url.pathname.endsWith("/invitations"))
            return jsonResponse(200, []);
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
