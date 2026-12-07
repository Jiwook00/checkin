// 도메인 규칙 테스트 (#146). E9~E11
//
// 운영 저장소(createSupabaseRules)를 진짜 supabase-js 클라이언트로 만들고, PostgREST 요청은 가짜 fetch 가 받는다

import {
  assert,
  assertEquals,
  assertFalse,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { createClient } from "@supabase/supabase-js";
import {
  installFakeFetch,
  jsonResponse,
  type RecordedCall,
} from "../_shared/testing.ts";
import { applyRule, createSupabaseRules, type DomainRule } from "./rules.ts";

const SUPABASE_URL = "http://supabase.test";
const admin = createClient(SUPABASE_URL, "service-role-test");

const rule = (consecutive_failures: number): DomainRule => ({
  hostname: "blog.example.com",
  selector: "article.post",
  source: "llm",
  hit_count: 3,
  consecutive_failures,
});

/** PostgREST 요청을 받아 기록한다. status 로 실패를 흉내 낸다 */
async function withRest<T>(
  status: number,
  body: unknown,
  run: () => Promise<T>,
): Promise<{ result: T; calls: RecordedCall[] }> {
  const fake = installFakeFetch((c) =>
    c.url.startsWith(`${SUPABASE_URL}/rest/v1/checkin_parse_rules`)
      ? jsonResponse(status, body)
      : undefined,
  );
  try {
    const result = await run();
    assertEquals(fake.unexpected, []);
    return { result, calls: fake.calls };
  } finally {
    fake.restore();
  }
}

// 운영 저장소는 실패하면 console.error 로 남긴다. 테스트 출력에는 남기지 않는다
function quietly<T>(run: () => Promise<T>): Promise<T> {
  const original = console.error;
  console.error = () => {};
  return run().finally(() => {
    console.error = original;
  });
}

Deno.test("E9 연속 실패가 2번에 닿으면 규칙을 비활성화한다", async () => {
  const store = createSupabaseRules(admin);

  const first = await withRest(204, null, () => store.recordFailure(rule(0)));
  assertFalse(first.result.disabled);
  const firstPatch = JSON.parse(first.calls[0].body);
  assertEquals(firstPatch.consecutive_failures, 1);
  assertFalse("disabled_at" in firstPatch);

  const second = await withRest(204, null, () => store.recordFailure(rule(1)));
  assert(second.result.disabled);
  const secondPatch = JSON.parse(second.calls[0].body);
  assertEquals(secondPatch.consecutive_failures, 2);
  assertEquals(typeof secondPatch.disabled_at, "string");
  assertStringIncludes(second.calls[0].url, "hostname=eq.blog.example.com");
});

Deno.test(
  "E9 쓰기가 실패해도 비활성 판정은 그대로 돌려주고 던지지 않는다",
  async () => {
    const store = createSupabaseRules(admin);
    const { result } = await quietly(() =>
      withRest(500, { message: "boom" }, () => store.recordFailure(rule(1))),
    );
    assert(result.disabled);
  },
);

Deno.test("E9 적중하면 연속 실패를 0으로 되돌린다", async () => {
  const store = createSupabaseRules(admin);
  const { calls } = await withRest(204, null, () => store.recordHit(rule(1)));
  const patch = JSON.parse(calls[0].body);
  assertEquals(patch.hit_count, 4);
  assertEquals(patch.consecutive_failures, 0);
});

Deno.test(
  "E10 규칙 조회는 활성 규칙만 찾고, 실패하면 규칙 없음으로 본다",
  async () => {
    const store = createSupabaseRules(admin);

    const found = await withRest(200, rule(0), () =>
      store.get("blog.example.com"),
    );
    assertEquals(found.result, rule(0));
    assertStringIncludes(found.calls[0].url, "disabled_at=is.null");

    const failed = await quietly(() =>
      withRest(500, { message: "boom" }, () => store.get("blog.example.com")),
    );
    assertEquals(failed.result, null);
  },
);

Deno.test(
  "E10 LLM이 찾은 셀렉터를 저장하면 비활성 행도 덮어써 다시 켠다",
  async () => {
    const store = createSupabaseRules(admin);
    const { result, calls } = await withRest(201, null, () =>
      store.saveFromLlm("blog.example.com", "article.post", "https://x.test/1"),
    );
    assert(result);
    assertEquals(calls[0].method, "POST");
    assertStringIncludes(calls[0].url, "on_conflict=hostname");
    const row = JSON.parse(calls[0].body);
    assertEquals(row.disabled_at, null);
    assertEquals(row.consecutive_failures, 0);
    assertEquals(row.source, "llm");

    const failed = await quietly(() =>
      withRest(500, { message: "boom" }, () =>
        store.saveFromLlm(
          "blog.example.com",
          "article.post",
          "https://x.test/1",
        ),
      ),
    );
    assertFalse(failed.result);
  },
);

const paragraph =
  "회고를 쓰면서 이번 달에 무엇을 배웠는지 천천히 돌아보았다. 작은 습관을 바꾸는 데에도 생각보다 오랜 시간이 걸렸고, 그 과정에서 기록의 힘을 다시 느꼈다.";
const body = Array.from({ length: 6 }, () => `<p>${paragraph}</p>`).join("");

Deno.test("E11 저장된 셀렉터가 정확히 하나에 맞으면 본문을 뽑는다", () => {
  const html = `<html><head><title>11월 회고</title></head><body><nav>메뉴</nav><article class="post">${body}</article></body></html>`;
  const check = applyRule(html, "article.post");
  assert(check.ok, check.ok ? "" : check.reason);
  assertEquals(check.parsed.tier, "domain_rule");
  assertStringIncludes(check.parsed.content_markdown, "기록의 힘");
  assertFalse(check.parsed.content_markdown.includes("메뉴"));
});

Deno.test(
  "E11 셀렉터가 없거나 여러 개에 맞거나 본문이 아닌 영역이면 쓰지 않는다",
  () => {
    const cases: [string, string][] = [
      [`<html><body><div>${body}</div></body></html>`, "article.post"],
      [
        `<html><body><article class="post">${body}</article><article class="post">${body}</article></body></html>`,
        "article.post",
      ],
      [
        `<html><body><footer><div class="post">${body}</div></footer></body></html>`,
        ".post",
      ],
      [`<html><body><main>${body}</main></body></html>`, "main"],
      [
        `<html><body><article class="post"><p>짧다</p></article></body></html>`,
        "article.post",
      ],
    ];
    for (const [html, selector] of cases) {
      const check = applyRule(html, selector);
      assertFalse(check.ok, `${selector} 가 통과했다`);
    }
  },
);
