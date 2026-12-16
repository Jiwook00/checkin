import type { SupabaseClient } from "npm:@supabase/supabase-js@2.97.0";
import type { ZodRawShape } from "npm:zod@3.25.76";

export const SITE = "https://monthly-checkin.vercel.app";

// 한 번에 받을 수 있는 최대 회차 수. 본문 전체를 돌려주는 도구의 응답 크기를 묶는다
export const MAX_SESSIONS = 12;

// db는 호출자의 JWT로 만든 클라이언트다 (서비스 롤 금지). userId는 getUser가 돌려준 id라
// 도구 입력으로 바꿀 수 없다. 도구 파일은 자기 RPC 타입으로 db를 좁혀 쓴다
export type ToolContext = {
  // deno-lint-ignore no-explicit-any
  db: SupabaseClient<any>;
  userId: string;
};

export type ToolResult = {
  content: { type: "text"; text: string }[];
  isError?: boolean;
};

export type Tool = {
  name: string;
  config: {
    description: string;
    inputSchema: ZodRawShape;
    annotations: { readOnlyHint: boolean };
  };
  // deno-lint-ignore no-explicit-any
  handler: (args: any, ctx: ToolContext) => ToolResult | Promise<ToolResult>;
};

export function jsonContent(value: unknown): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value) }] };
}

export function toolError(message: string): ToolResult & { isError: true } {
  return { content: [{ type: "text", text: message }], isError: true };
}

const SESSION = /^(\d{4})-(0[1-9]|1[0-2])$/;

// "11월 회고". 12월 회차는 한 해를 돌아보는 회고라 "2026년 회고"
// (src/lib/write-session.ts의 formatSessionLabel과 같은 규칙)
export function sessionLabel(session: string): string {
  const match = SESSION.exec(session);
  if (!match) return session;
  const month = Number(match[2]);
  return `${month === 12 ? `${Number(match[1])}년` : `${month}월`} 회고`;
}

export type SessionRange =
  | { ok: true; sessions: { session: string; label: string }[] }
  | { ok: false; error: ReturnType<typeof toolError> };

// from~to(둘 다 포함)의 회차 목록. 형식·순서·12회차 상한을 어기면 한국어 도구 오류
export function parseSessionRange(from: string, to: string): SessionRange {
  const a = SESSION.exec(from);
  const b = SESSION.exec(to);
  if (!a || !b) {
    return {
      ok: false,
      error: toolError("회차는 YYYY-MM 형식으로 입력해 주세요. 예: 2026-09"),
    };
  }
  const start = Number(a[1]) * 12 + Number(a[2]) - 1;
  const end = Number(b[1]) * 12 + Number(b[2]) - 1;
  if (start > end) {
    return {
      ok: false,
      error: toolError("시작 회차가 끝 회차보다 늦습니다."),
    };
  }
  if (end - start + 1 > MAX_SESSIONS) {
    return {
      ok: false,
      error: toolError(
        `한 번에 최대 ${MAX_SESSIONS}회차까지 조회할 수 있습니다. 범위를 나눠 다시 요청해 주세요.`,
      ),
    };
  }
  const sessions = [];
  for (let n = start; n <= end; n++) {
    const session = `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(
      2,
      "0",
    )}`;
    sessions.push({ session, label: sessionLabel(session) });
  }
  return { ok: true, sessions };
}
