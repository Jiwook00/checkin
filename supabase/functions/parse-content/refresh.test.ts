// 링크 글 본문 갱신 테스트 (#216). E18~E20
//
// index.ts 를 그대로 불러와 Deno.serve 에 넘긴 핸들러를 가로챈다. Supabase(인증·PostgREST·Storage)·원문 블로그·
// 이미지 서버는 모두 가짜 fetch 가 받는다. PostgREST 가짜는 PATCH 의 필터(id·member_id·source_url·updated_at)를
// 실제 행에 대조해서, 버전 조건이 빠지면 테스트가 실패한다

import { assert, assertEquals, assertFalse } from "jsr:@std/assert@1";
import {
  captureServeHandler,
  installFakeFetch,
  jsonResponse,
  type RecordedCall,
} from "../_shared/testing.ts";

const SUPABASE_URL = "http://supabase.test";
const ME = "user-me";
const OTHER = "user-other";
const ARTICLE = "11111111-1111-4111-8111-111111111111";
const SOURCE = "https://blog.example.com/post";
const T0 = "2026-11-01T00:00:00.123456+00:00";

Deno.env.set("SUPABASE_URL", SUPABASE_URL);
Deno.env.set("SUPABASE_ANON_KEY", "anon-test");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-test");
Deno.env.delete("ANTHROPIC_API_KEY");

const handle = await captureServeHandler(() => import("./index.ts"));

const filler = "회고를 쓰면서 한 달을 돌아보니 생각보다 많은 일이 있었다. ";
const page = (body: string, imgs: string[] = []) =>
  `<html><head><title>원문 제목</title></head><body><article><p>${body.repeat(8)}</p>${imgs
    .map((src) => `<img src="${src}">`)
    .join("")}</article></body></html>`;

interface Row {
  id: string;
  member_id: string;
  content_type: string;
  source_url: string | null;
  source_type: string;
  title: string;
  session: string;
  presentation_order: number;
  created_at: string;
  avatar: unknown;
  content_html: string | null;
  content_markdown: string;
  parse_status: string | null;
  updated_at: string | null;
}

const baseRow = (): Row => ({
  id: ARTICLE,
  member_id: ME,
  content_type: "url",
  source_url: SOURCE,
  source_type: "other",
  title: "내가 붙인 제목",
  session: "2026-10",
  presentation_order: 7,
  created_at: "2026-10-31T00:00:00+00:00",
  avatar: { face: "smile" },
  content_html: "<p>옛 본문</p>",
  content_markdown: "옛 본문",
  parse_status: "ok",
  updated_at: T0,
});

interface World {
  row: Row | null;
  // false 면 auth 서버가 세션을 거절한다
  session: boolean;
  allowed: boolean;
  // 원문·이미지 서버 응답. 문자열 키는 URL
  pages: Record<string, () => Response>;
  patchResponse?: () => Response;
  // 원문을 받는 중에 일어나는 일 (다른 요청의 저장 등)
  duringFetch?: () => void;
  patches: { query: URLSearchParams; body: Record<string, unknown> }[];
  attempts: Record<string, unknown>[];
  uploaded: string[];
  removed: string[];
}

const png = () =>
  new Response(new Uint8Array([137, 80, 78, 71]), {
    headers: { "Content-Type": "image/png" },
  });

function newWorld(over: Partial<World> = {}): World {
  return {
    row: baseRow(),
    session: true,
    allowed: true,
    pages: {
      [SOURCE]: () =>
        new Response(page(filler, ["https://img.example.com/a.png"]), {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
      "https://img.example.com/a.png": png,
    },
    patches: [],
    attempts: [],
    uploaded: [],
    removed: [],
    ...over,
  };
}

function matches(row: Row, query: URLSearchParams): boolean {
  for (const [key, value] of query) {
    if (key === "select") continue;
    const actual = (row as unknown as Record<string, unknown>)[key];
    if (value === "is.null") {
      if (actual != null) return false;
    } else if (value.startsWith("eq.")) {
      if (String(actual) !== value.slice(3)) return false;
    }
  }
  return true;
}

function route(world: World) {
  return (call: RecordedCall): Response | undefined => {
    const url = new URL(call.url);
    const asObject = call.headers.get("accept")?.includes("pgrst.object");
    const rows = (list: unknown[]) =>
      asObject
        ? list.length
          ? jsonResponse(200, list[0])
          : jsonResponse(406, { code: "PGRST116", message: "no rows" })
        : jsonResponse(200, list);

    if (call.url === `${SUPABASE_URL}/auth/v1/user`) {
      return world.session
        ? jsonResponse(200, {
            id: ME,
            email: "me@example.com",
            aud: "authenticated",
            app_metadata: {},
            user_metadata: {},
            created_at: "2026-01-01T00:00:00Z",
          })
        : jsonResponse(401, { message: "invalid" });
    }
    if (url.pathname === "/rest/v1/checkin_allowed_members") {
      return rows(world.allowed ? [{ nickname: "나" }] : []);
    }
    if (url.pathname === "/rest/v1/checkin_parse_rules") return rows([]);
    if (url.pathname === "/rest/v1/checkin_parse_attempts") {
      world.attempts.push(JSON.parse(call.body));
      return new Response(null, { status: 201 });
    }
    if (url.pathname === "/rest/v1/checkin_retrospectives") {
      if (call.method === "GET") {
        return rows(
          world.row && matches(world.row, url.searchParams) ? [world.row] : [],
        );
      }
      if (call.method === "PATCH") {
        world.patches.push({
          query: url.searchParams,
          body: JSON.parse(call.body),
        });
        if (world.patchResponse) return world.patchResponse();
        if (world.row && matches(world.row, url.searchParams)) {
          Object.assign(world.row, JSON.parse(call.body));
          return jsonResponse(200, [world.row]);
        }
        return jsonResponse(200, []);
      }
    }
    if (
      call.method === "POST" &&
      url.pathname.startsWith("/storage/v1/object/checkin-images/")
    ) {
      world.uploaded.push(
        decodeURIComponent(
          url.pathname.slice("/storage/v1/object/checkin-images/".length),
        ),
      );
      return jsonResponse(200, { Key: "ok" });
    }
    if (
      call.method === "DELETE" &&
      url.pathname === "/storage/v1/object/checkin-images"
    ) {
      world.removed.push(...JSON.parse(call.body).prefixes);
      return jsonResponse(200, []);
    }
    const serve = world.pages[call.url];
    if (serve) {
      if (call.url === SOURCE) world.duringFetch?.();
      return serve();
    }
    return undefined;
  };
}

function request(body: unknown, auth = true): Request {
  return new Request("http://localhost/parse-content", {
    method: "POST",
    headers: auth
      ? { Authorization: "Bearer jwt", "Content-Type": "application/json" }
      : { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function run(
  world: World,
  body: unknown = { article_id: ARTICLE },
  auth = true,
) {
  const fake = installFakeFetch(route(world));
  try {
    const res = await handle(request(body, auth));
    const json = await res.json();
    return { res, json, fake };
  } finally {
    fake.restore();
  }
}

const touched = (calls: RecordedCall[], world: World) =>
  calls.filter(
    (c) =>
      c.url.startsWith("https://blog.example.com") ||
      c.url.startsWith("https://img.example.com") ||
      c.url.includes("/storage/") ||
      (c.method !== "GET" && c.url.includes("checkin_retrospectives")),
  ).length + world.patches.length;

/** 거절된 요청: 파서·이미지 호출도, 글 변경도 없다 */
function assertRejected(
  r: Awaited<ReturnType<typeof run>>,
  world: World,
  status: number,
) {
  assertEquals(r.res.status, status);
  assertEquals(r.json.success, false);
  assertEquals(touched(r.fake.calls, world), 0);
  assertEquals(r.fake.unexpected, []);
}

// ── E18: 누가 무엇을 갱신할 수 있는가 ─────────────────────────────

Deno.test("E18 비로그인이면 아무것도 부르지 않고 401", async () => {
  const world = newWorld();
  const r = await run(world, { article_id: ARTICLE }, false);
  assertRejected(r, world, 401);
  assertEquals(r.fake.calls.length, 0);
});

Deno.test("E18 유효하지 않은 세션이면 401", async () => {
  const world = newWorld({ session: false });
  assertRejected(await run(world), world, 401);
});

Deno.test("E18 화이트리스트에서 빠진 사용자는 403", async () => {
  const world = newWorld({ allowed: false });
  assertRejected(await run(world), world, 403);
});

Deno.test("E18 다른 글쓴이의 글은 거절한다 (관리자 여부와 무관)", async () => {
  const world = newWorld({ row: { ...baseRow(), member_id: OTHER } });
  assertRejected(await run(world), world, 403);
});

Deno.test("E18 직접 쓴 글은 거절한다", async () => {
  const world = newWorld({ row: { ...baseRow(), content_type: "written" } });
  assertRejected(await run(world), world, 400);
});

Deno.test("E18 저장된 원문 주소가 없으면 거절한다", async () => {
  const world = newWorld({ row: { ...baseRow(), source_url: null } });
  assertRejected(await run(world), world, 400);
});

Deno.test("E18 저장된 원문 주소가 허용되지 않는 주소면 거절한다", async () => {
  const world = newWorld({
    row: { ...baseRow(), source_url: "http://169.254.169.254/latest" },
  });
  assertRejected(await run(world), world, 400);
});

Deno.test("E18 없는 글 ID는 404", async () => {
  const world = newWorld({ row: null });
  assertRejected(await run(world), world, 404);
});

Deno.test("E18 글 ID 형식이 아니면 400", async () => {
  const world = newWorld();
  assertRejected(await run(world, { article_id: "x'; drop" }), world, 400);
});

Deno.test(
  "E18 요청에 담긴 주소는 쓰지 않고 저장된 원문 주소만 가져온다",
  async () => {
    const world = newWorld();
    const r = await run(world, {
      article_id: ARTICLE,
      source_url: "https://evil.example.com/steal",
      session: "2099-01",
      title: "바꾸지 마",
    });
    assertEquals(r.res.status, 200);
    assertFalse(r.fake.calls.some((c) => c.url.includes("evil.example.com")));
    assertEquals(world.row?.title, "내가 붙인 제목");
    assertEquals(world.row?.session, "2026-10");
  },
);

// ── E19: 성공하면 같은 글의 본문만 바뀐다 ─────────────────────────

Deno.test(
  "E19 ok 본문과 이미지가 준비되면 같은 글의 본문·상태·갱신 시각만 바뀐다",
  async () => {
    const world = newWorld();
    const before = { ...world.row! };
    const r = await run(world);

    assertEquals(r.res.status, 200);
    assertEquals(r.json.success, true);
    assertEquals(world.patches.length, 1);
    assertEquals(
      Object.keys(world.patches[0].body).sort(),
      ["content_html", "content_markdown", "parse_status", "updated_at"].sort(),
    );

    const after = world.row!;
    // 바뀌는 것
    assert(after.content_html?.includes("회고를 쓰면서"));
    assert(after.content_markdown.includes("회고를 쓰면서"));
    assertEquals(after.parse_status, "ok");
    assert(after.updated_at !== before.updated_at);
    // 새 이미지 주소는 Storage 주소고, 원본 주소는 두 형식 어디에도 남지 않는다
    assertEquals(world.uploaded.length, 1);
    for (const body of [after.content_html!, after.content_markdown]) {
      assert(body.includes(`${SUPABASE_URL}/storage/v1/object/public/`));
      assertFalse(body.includes("img.example.com"));
    }
    // 그대로인 것
    const {
      content_html,
      content_markdown,
      parse_status,
      updated_at,
      ...kept
    } = after;
    const {
      content_html: _h,
      content_markdown: _m,
      parse_status: _p,
      updated_at: _u,
      ...keptBefore
    } = before;
    void [content_html, content_markdown, parse_status, updated_at];
    assertEquals(kept, keptBefore);

    // INSERT·DELETE 는 없다 (새 글 알림 트리거는 INSERT 에만 걸린다)
    assertFalse(
      r.fake.calls.some(
        (c) =>
          c.url.includes("checkin_retrospectives") &&
          (c.method === "POST" || c.method === "DELETE"),
      ),
    );
  },
);

Deno.test("E19 파싱 시도는 같은 글 ID와 user 로 기록한다", async () => {
  const world = newWorld();
  await run(world);
  assertEquals(world.attempts.length, 1);
  const a = world.attempts[0];
  assertEquals(a.retrospective_id, ARTICLE);
  assertEquals(a.trigger, "user");
  assertEquals(a.status, "ok");
  assertEquals(a.source_url, SOURCE);
});

Deno.test("E19 failed 로 저장된 링크 글도 ok 로 복구된다", async () => {
  const world = newWorld({
    row: {
      ...baseRow(),
      parse_status: "failed",
      content_html: null,
      content_markdown: "",
    },
  });
  const r = await run(world);
  assertEquals(r.json.success, true);
  assertEquals(world.row?.parse_status, "ok");
  assert(world.row!.content_markdown.length > 100);
});

Deno.test("E19 이미지가 없는 글도 갱신된다", async () => {
  const world = newWorld();
  world.pages[SOURCE] = () =>
    new Response(page(filler), { headers: { "Content-Type": "text/html" } });
  const r = await run(world);
  assertEquals(r.json.success, true);
  assertEquals(world.uploaded.length, 0);
});

// ── E20: 실패하면 기존 본문이 남는다 ──────────────────────────────

function assertKept(world: World, before: Row) {
  assertEquals(world.row, before);
  assertEquals(world.patches.length, 0);
}

Deno.test(
  "E20 추출 실패면 본문과 상태를 유지하고 시도를 failed 로 기록한다",
  async () => {
    const world = newWorld();
    world.pages[SOURCE] = () => new Response("not found", { status: 404 });
    const before = { ...world.row! };
    const r = await run(world);
    assertEquals(r.json.success, false);
    assertEquals(r.json.retryable, false);
    assertKept(world, before);
    assertEquals(world.attempts[0].status, "failed");
    assertEquals(world.attempts[0].retrospective_id, ARTICLE);
    assertEquals(world.uploaded.length, 0);
  },
);

Deno.test(
  "E20 degraded 결과는 반영하지 않고 이미지도 올리지 않는다",
  async () => {
    const world = newWorld();
    world.pages[SOURCE] = () =>
      new Response(
        `<html><head><title>t</title></head><body><article><p>${"짧은 글입니다. ".repeat(15)}</p></article></body></html>`,
        { headers: { "Content-Type": "text/html" } },
      );
    const before = { ...world.row! };
    const r = await run(world);
    assertEquals(r.json.success, false);
    assertEquals(r.json.error_code, "LOW_QUALITY");
    assertKept(world, before);
    assertEquals(world.attempts[0].status, "degraded");
    assertEquals(world.uploaded.length, 0);
  },
);

Deno.test(
  "E20 이미지가 하나라도 실패하면 반영하지 않고 이번에 올린 파일을 지운다",
  async () => {
    const world = newWorld();
    world.pages[SOURCE] = () =>
      new Response(
        page(filler, [
          "https://img.example.com/a.png",
          "https://img.example.com/b.png",
        ]),
        { headers: { "Content-Type": "text/html" } },
      );
    world.pages["https://img.example.com/b.png"] = () =>
      new Response("gone", { status: 404 });
    const before = { ...world.row! };
    const r = await run(world);
    assertEquals(r.json.success, false);
    assertEquals(r.json.error_code, "IMAGE_FAILED");
    assertEquals(r.json.retryable, true);
    assertKept(world, before);
    assertEquals(world.uploaded.length, 1);
    assertEquals(world.removed, world.uploaded);
    assertEquals(world.attempts[0].error_stage, "store");
    assertEquals(world.attempts[0].error_code, "IMAGE_FAILED");
  },
);

Deno.test(
  "E20 DB 오류가 확정되면 본문을 유지하고 새 파일을 지운다",
  async () => {
    const world = newWorld({
      patchResponse: () =>
        jsonResponse(500, { code: "XX000", message: "boom", details: "" }),
    });
    const before = { ...world.row! };
    const r = await run(world);
    assertEquals(r.res.status, 500);
    assertEquals(r.json.error_code, "STORE_FAILED");
    assertEquals(r.json.retryable, true);
    assertEquals(world.row, before);
    assertEquals(world.removed, world.uploaded);
    assertEquals(world.attempts[0].error_code, "STORE_FAILED");
  },
);

Deno.test(
  "E20 저장 성공 여부를 알 수 없으면 새 파일을 지우지 않는다",
  async () => {
    const world = newWorld({
      patchResponse: () => {
        throw new TypeError("network down");
      },
    });
    const r = await run(world);
    assertEquals(r.json.success, false);
    assertEquals(r.json.retryable, true);
    assertEquals(world.uploaded.length, 1);
    assertEquals(world.removed, []);
  },
);

Deno.test(
  "E20 읽은 뒤 다른 수정이 먼저 저장되면 늦은 결과는 덮지 않는다",
  async () => {
    const world = newWorld();
    // 원문을 받는 사이 다른 요청이 같은 글을 저장했다
    world.duringFetch = () => {
      world.row!.content_markdown = "먼저 저장된 본문";
      world.row!.updated_at = "2026-11-02T00:00:00.000+00:00";
    };
    const r = await run(world);
    assertEquals(r.res.status, 409);
    assertEquals(r.json.error_code, "CONFLICT");
    assertEquals(r.json.retryable, true);
    assertEquals(world.row?.content_markdown, "먼저 저장된 본문");
    assertEquals(world.removed, world.uploaded);
    assertEquals(world.attempts[0].error_code, "CONFLICT");
  },
);

Deno.test("E20 같은 버전에서 시작한 두 요청 중 하나만 저장된다", async () => {
  const world = newWorld();
  let n = 0;
  world.pages[SOURCE] = () => {
    n++;
    return new Response(page(`요청${n}의 본문. ${filler}`, []), {
      headers: { "Content-Type": "text/html" },
    });
  };
  const fake = installFakeFetch(route(world));
  try {
    const [a, b] = await Promise.all([
      handle(request({ article_id: ARTICLE })),
      handle(request({ article_id: ARTICLE })),
    ]);
    assertEquals([a.status, b.status].sort(), [200, 409]);
    assertEquals(fake.unexpected, []);
  } finally {
    fake.restore();
  }
  assertEquals(world.patches.length, 2);
  // 먼저 도착한 저장이 남고, 늦게 도착한 요청의 본문은 반영되지 않는다
  assertEquals(
    world.row!.content_markdown,
    world.patches[0].body.content_markdown,
  );
  assert(
    world.row!.content_markdown !== world.patches[1].body.content_markdown,
  );
});

Deno.test(
  "E20 갱신 시각이 NULL 인 기존 글도 버전 조건으로 읽고 저장한다",
  async () => {
    const world = newWorld({ row: { ...baseRow(), updated_at: null } });
    const r = await run(world);
    assertEquals(r.json.success, true);
    assertEquals(world.patches[0].query.get("updated_at"), "is.null");
    assert(world.row!.updated_at !== null);
  },
);

Deno.test(
  "E20 갱신 시각이 NULL 인 글에서 다른 저장이 먼저면 덮지 않는다",
  async () => {
    const world = newWorld({ row: { ...baseRow(), updated_at: null } });
    world.duringFetch = () => {
      world.row!.updated_at = "2026-11-02T00:00:00.000+00:00";
    };
    const r = await run(world);
    assertEquals(r.res.status, 409);
  },
);

// ── E20: 기존 등록은 그대로 ───────────────────────────────────────

Deno.test(
  "E20 기존 등록: 성공하면 글을 INSERT 하고 이미지 목록을 돌려준다",
  async () => {
    const world = newWorld();
    const inserted: Record<string, unknown>[] = [];
    const base = route(world);
    const fake = installFakeFetch((c) => {
      if (
        c.method === "POST" &&
        new URL(c.url).pathname === "/rest/v1/checkin_retrospectives"
      ) {
        const body = JSON.parse(c.body);
        inserted.push(body);
        return jsonResponse(201, {
          ...body,
          id: ARTICLE,
          updated_at: T0,
        });
      }
      return base(c);
    });
    try {
      const res = await handle(
        request({ source_url: SOURCE, session: "2026-10", title: "" }),
      );
      const json = await res.json();
      assertEquals(json.success, true);
      assertEquals(json.data.id, ARTICLE);
      assertEquals(json.image_urls, ["https://img.example.com/a.png"]);
      assertEquals(inserted.length, 1);
      assertEquals(inserted[0].parse_status, "ok");
      assertEquals(world.uploaded.length, 0);
    } finally {
      fake.restore();
    }
  },
);

Deno.test("E20 기존 등록: 추출 실패면 링크만 저장한다", async () => {
  const world = newWorld();
  world.pages[SOURCE] = () => new Response("nope", { status: 404 });
  const inserted: Record<string, unknown>[] = [];
  const base = route(world);
  const fake = installFakeFetch((c) => {
    if (
      c.method === "POST" &&
      new URL(c.url).pathname === "/rest/v1/checkin_retrospectives"
    ) {
      inserted.push(JSON.parse(c.body));
      return jsonResponse(201, { id: ARTICLE });
    }
    return base(c);
  });
  try {
    const res = await handle(
      request({ source_url: SOURCE, session: "2026-10", title: "제목" }),
    );
    const json = await res.json();
    assertEquals(json.success, false);
    assertEquals(json.article_id, ARTICLE);
    assertEquals(inserted[0].parse_status, "failed");
    assertEquals(inserted[0].content_markdown, "");
  } finally {
    fake.restore();
  }
});
