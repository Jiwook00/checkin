import { createClient } from "@supabase/supabase-js";
import { DemoBlockedError } from "./errors";

// 둘러보기에서 쓰는 Supabase 클라이언트. 어떤 호출도 네트워크로 나가지 않고,
// 세션을 저장·갱신·복원하지 않아서 같은 브라우저의 실제 멤버 세션 토큰도 읽지 않는다 (#292)
export const BLOCKED_AUTH_OPTIONS = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
} as const;

export function createBlockedSupabaseClient(url: string) {
  return createClient(url, "demo", {
    auth: BLOCKED_AUTH_OPTIONS,
    global: { fetch: () => Promise.reject(new DemoBlockedError()) },
  });
}
