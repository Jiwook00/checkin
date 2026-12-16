// V60 OAuth 동의 요청 읽기·결정 (#335)
import { describe, expect, it, vi } from "vitest";
import {
  decideConsent,
  loadConsentRequest,
  scopeLabels,
  type ConsentOAuth,
} from "./oauth-consent";

const details = {
  authorization_id: "auth-1",
  redirect_uri: "https://claude.ai/api/mcp/auth_callback",
  client: {
    id: "c1",
    name: "Claude",
    uri: "https://claude.ai",
    logo_uri: "",
  },
  user: { id: "u1", email: "a@example.com" },
  scope: "openid email",
};

// 필요한 세 메서드만 가진 가짜라 타입을 맞출 수 없다
/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
function fake(overrides: Record<string, unknown> = {}): ConsentOAuth {
  return {
    getAuthorizationDetails: vi.fn(async () => ({
      data: details,
      error: null,
    })),
    approveAuthorization: vi.fn(async () => ({
      data: { redirect_url: "https://claude.ai/cb?code=x" },
      error: null,
    })),
    denyAuthorization: vi.fn(async () => ({
      data: { redirect_url: "https://claude.ai/cb?error=access_denied" },
      error: null,
    })),
    ...overrides,
  } as unknown as ConsentOAuth;
}
/* eslint-enable @typescript-eslint/no-unsafe-type-assertion */

describe("OAuth 동의 요청", () => {
  it("V60 요청한 클라이언트 이름과 범위를 읽어 온다", async () => {
    const result = await loadConsentRequest(fake(), "auth-1");
    expect(result).toEqual({
      kind: "details",
      authorizationId: "auth-1",
      clientName: "Claude",
      clientUri: "https://claude.ai",
      scopes: ["openid", "email"],
    });
  });

  it("V60 authorization_id가 없으면 요청 없이 오류다", async () => {
    const oauth = fake();
    expect(await loadConsentRequest(oauth, null)).toEqual({ kind: "error" });
    expect(oauth.getAuthorizationDetails).not.toHaveBeenCalled();
  });

  it("V60 이미 동의한 요청은 바로 돌려보낼 주소를 준다", async () => {
    const oauth = fake({
      getAuthorizationDetails: vi.fn(async () => ({
        data: { redirect_url: "https://claude.ai/cb?code=y" },
        error: null,
      })),
    });
    expect(await loadConsentRequest(oauth, "auth-1")).toEqual({
      kind: "redirect",
      url: "https://claude.ai/cb?code=y",
    });
  });

  it("V60 조회가 실패하면 오류다", async () => {
    const oauth = fake({
      getAuthorizationDetails: vi.fn(async () => ({
        data: null,
        error: new Error("expired"),
      })),
    });
    expect(await loadConsentRequest(oauth, "auth-1")).toEqual({
      kind: "error",
    });
  });

  it("V60 승인은 approveAuthorization을, 거절은 denyAuthorization을 부르고 돌려받은 주소를 준다", async () => {
    const oauth = fake();
    expect(await decideConsent(oauth, "auth-1", "approve")).toEqual({
      ok: true,
      url: "https://claude.ai/cb?code=x",
    });
    expect(oauth.approveAuthorization).toHaveBeenCalledWith("auth-1", {
      skipBrowserRedirect: true,
    });
    expect(oauth.denyAuthorization).not.toHaveBeenCalled();

    expect(await decideConsent(oauth, "auth-1", "deny")).toEqual({
      ok: true,
      url: "https://claude.ai/cb?error=access_denied",
    });
    expect(oauth.denyAuthorization).toHaveBeenCalledWith("auth-1", {
      skipBrowserRedirect: true,
    });
  });

  it("V60 결정이 실패하면 이동하지 않고 실패를 돌려준다", async () => {
    const oauth = fake({
      approveAuthorization: vi.fn(async () => ({
        data: null,
        error: new Error("boom"),
      })),
    });
    expect(await decideConsent(oauth, "auth-1", "approve")).toEqual({
      ok: false,
    });
  });

  it("V60 범위는 한국어 설명으로 바꾸고 모르는 범위는 그대로 보여 준다", () => {
    expect(scopeLabels(["openid", "email", "custom:x"])).toEqual([
      "체크인 계정으로 로그인",
      "이메일 주소 확인",
      "custom:x",
    ]);
  });
});
