import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseSessionRange, sessionLabel } from "./shared.ts";

Deno.test("#342 회차 표시 이름은 앱과 같다 (12월은 해 회고)", () => {
  assertEquals(sessionLabel("2026-11"), "11월 회고");
  assertEquals(sessionLabel("2026-01"), "1월 회고");
  assertEquals(sessionLabel("2026-12"), "2026년 회고");
});

Deno.test("#342 회차 범위 '2026-09'~'2026-11'을 회차 목록으로 푼다", () => {
  const range = parseSessionRange("2026-09", "2026-11");
  assertEquals(range.ok, true);
  if (!range.ok) return;
  assertEquals(range.sessions, [
    { session: "2026-09", label: "9월 회고" },
    { session: "2026-10", label: "10월 회고" },
    { session: "2026-11", label: "11월 회고" },
  ]);
});

Deno.test("#342 연도를 넘는 범위와 정확히 12회차는 허용한다", () => {
  const range = parseSessionRange("2025-12", "2026-11");
  assertEquals(range.ok && range.sessions.length, 12);
  assertEquals(range.ok && range.sessions[0].label, "2025년 회고");
  assertEquals(parseSessionRange("2026-05", "2026-05").ok, true);
});

Deno.test(
  "#342 형식이 틀리거나 from > to이거나 12회차를 넘으면 한국어 도구 오류",
  () => {
    for (const [from, to] of [
      ["2026-9", "2026-11"],
      ["2026-13", "2026-12"],
      ["abc", "2026-11"],
      ["2026-11", "2026-09"],
      ["2025-11", "2026-11"],
    ]) {
      const range = parseSessionRange(from, to);
      assertEquals(range.ok, false);
      if (range.ok) continue;
      assertEquals(range.error.isError, true);
      assertStringIncludes(range.error.content[0].text, "회차");
    }
  },
);
