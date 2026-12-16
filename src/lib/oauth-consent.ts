// OAuth 2.1 동의 화면이 쓰는 읽기·결정 로직 (#335). Supabase Auth의 OAuth 서버(베타)를 부른다.
import type { SupabaseClient } from "@supabase/supabase-js";

export type ConsentOAuth = Pick<
  SupabaseClient["auth"]["oauth"],
  "getAuthorizationDetails" | "approveAuthorization" | "denyAuthorization"
>;

export type ConsentRequest = {
  kind: "details";
  authorizationId: string;
  clientName: string;
  clientUri: string;
  scopes: string[];
};

export type ConsentLoad =
  | ConsentRequest
  | { kind: "redirect"; url: string }
  | { kind: "error" };

export async function loadConsentRequest(
  oauth: ConsentOAuth,
  authorizationId: string | null,
): Promise<ConsentLoad> {
  if (!authorizationId) return { kind: "error" };
  try {
    const { data, error } =
      await oauth.getAuthorizationDetails(authorizationId);
    if (error || !data) return { kind: "error" };
    // 이미 동의한 요청이면 화면 없이 바로 돌려보낸다
    if ("redirect_url" in data)
      return { kind: "redirect", url: data.redirect_url };
    return {
      kind: "details",
      authorizationId: data.authorization_id,
      clientName: data.client.name,
      clientUri: data.client.uri,
      scopes: data.scope.split(/\s+/).filter(Boolean),
    };
  } catch {
    return { kind: "error" };
  }
}

export async function decideConsent(
  oauth: ConsentOAuth,
  authorizationId: string,
  decision: "approve" | "deny",
): Promise<{ ok: true; url: string } | { ok: false }> {
  try {
    const call =
      decision === "approve"
        ? oauth.approveAuthorization
        : oauth.denyAuthorization;
    const { data, error } = await call.call(oauth, authorizationId, {
      skipBrowserRedirect: true,
    });
    if (error || !data) return { ok: false };
    return { ok: true, url: data.redirect_url };
  } catch {
    return { ok: false };
  }
}

const SCOPE_LABELS: Record<string, string> = {
  openid: "체크인 계정으로 로그인",
  email: "이메일 주소 확인",
  profile: "이름·프로필 확인",
  phone: "전화번호 확인",
};

/** 모르는 범위는 가리지 않고 이름 그대로 보여 준다 */
export function scopeLabels(scopes: string[]): string[] {
  return scopes.map((scope) => SCOPE_LABELS[scope] ?? scope);
}
