// D 둘러보기 기반 (#292, 에픽 #290). D 절은 docs/acceptance.md에 있다
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAuth, type AuthApi } from "../../hooks/useAuth";
import { useDemoAuth } from "../../hooks/useDemoAuth";
import {
  BLOCKED_AUTH_OPTIONS,
  createBlockedSupabaseClient,
} from "./blocked-client";
import { DemoBlockedError } from "./errors";
import { isDemoPath } from "./mode";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("D1 /demo 경로 판별", () => {
  it("D1 /demo와 /demo/ 아래만 데모 경로다", () => {
    expect(isDemoPath("/demo")).toBe(true);
    expect(isDemoPath("/demo/")).toBe(true);
    expect(isDemoPath("/demo/2027/01")).toBe(true);
  });

  it("D1 /demo2·/demonstration·/·/vote/demo는 데모 경로가 아니다", () => {
    for (const path of ["/", "/demo2", "/demonstration", "/vote/demo", "/Demo"])
      expect(isDemoPath(path)).toBe(false);
  });

  it("D1 운영 빌드(개발 모드 아님)에서도 /demo면 IS_DEMO가 켜진다", async () => {
    vi.stubEnv("DEV", false);
    vi.stubGlobal("location", { pathname: "/demo" });
    const mode = await import("./mode");
    expect(mode.IS_DEMO).toBe(true);
    expect(mode.ROUTER_BASENAME).toBe("/demo");
  });

  it("D1 데모 경로에서 로드하면 IS_DEMO가 켜지고 basename이 /demo다", async () => {
    vi.stubGlobal("location", { pathname: "/demo/2027/01" });
    const mode = await import("./mode");
    expect(mode.IS_DEMO).toBe(true);
    expect(mode.ROUTER_BASENAME).toBe("/demo");
  });

  it("D1 데모 경로가 아니면 IS_DEMO가 꺼지고 basename이 없다", async () => {
    vi.stubGlobal("location", { pathname: "/vote" });
    const mode = await import("./mode");
    expect(mode.IS_DEMO).toBe(false);
    expect(mode.ROUTER_BASENAME).toBeUndefined();
  });
});

describe("D2 데모에서 Supabase 요청 0건", () => {
  const URL_ = "http://127.0.0.1:1";

  it("D2 읽기·쓰기·함수·스토리지 호출이 모두 DemoBlockedError로 거절되고 네트워크로 나가지 않는다", async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(new Response("{}")));
    vi.stubGlobal("fetch", fetchSpy);
    const client = createBlockedSupabaseClient(URL_);

    const results = await Promise.all([
      client.from("checkin_retrospectives").select("id"),
      client.from("checkin_comments").insert({ body: "x" }),
      client.rpc("checkin_me"),
      client.functions.invoke("parse-content", { body: {} }),
      client.storage.from("checkin-images").list(),
    ]);

    expect(fetchSpy).not.toHaveBeenCalled();
    for (const result of results) expect(result.error).toBeTruthy();
    // 함수 호출은 오류를 한 번 감싸서 돌려준다. 나머지는 원인이 그대로 보인다
    for (const result of results.filter((_, i) => i !== 3))
      expect(result.error).toMatchObject({
        message: expect.stringContaining("둘러보기") as unknown,
      });
  });

  it("D2 인증 호출(로그인·로그아웃·세션 갱신)도 네트워크로 나가지 않는다", async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(new Response("{}")));
    vi.stubGlobal("fetch", fetchSpy);
    const client = createBlockedSupabaseClient(URL_);

    await client.auth.signInWithPassword({ email: "a@b.c", password: "x" });
    await client.auth.signOut();
    await client.auth.getUser();
    await client.auth.refreshSession();

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("D2 실제 멤버의 세션 토큰을 읽지도 쓰지도 않는다", async () => {
    const store = new Map<string, string>([
      ["sb-127-auth-token", JSON.stringify({ access_token: "real-member" })],
    ]);
    const storage = {
      getItem: vi.fn((k: string) => store.get(k) ?? null),
      setItem: vi.fn((k: string, v: string) => void store.set(k, v)),
      removeItem: vi.fn((k: string) => void store.delete(k)),
    };
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("fetch", vi.fn());

    const client = createBlockedSupabaseClient(URL_);
    const { data } = await client.auth.getSession();

    expect(data.session).toBeNull();
    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(store.get("sb-127-auth-token")).toContain("real-member");
  });

  it("D2 차단 클라이언트는 세션을 저장·갱신하지 않고 주소의 인증 코드도 읽지 않는다", () => {
    expect(BLOCKED_AUTH_OPTIONS).toEqual({
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    });
  });
});

describe("D3 DemoBlockedError", () => {
  it("D3 이름과 한글 메시지를 가진 Error다", () => {
    const error = new DemoBlockedError();
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("DemoBlockedError");
    expect(error.message).toContain("둘러보기");
  });
});

describe("D2 데모 인증", () => {
  function render(onAuth: (auth: AuthApi) => void) {
    function Probe() {
      onAuth(useDemoAuth());
      return null;
    }
    renderToStaticMarkup(createElement(Probe));
  }

  function readAuth(): AuthApi {
    let auth: AuthApi | undefined;
    render((value) => (auth = value));
    if (!auth) throw new Error("훅이 값을 돌려주지 않았다");
    return auth;
  }

  it("D2 가상 멤버 1명으로 바로 로그인된 상태이고 관리자가 아니다", () => {
    const auth = readAuth();
    expect(auth.sessionUserId).toBe("00000000-0000-4000-8000-000000000001");
    expect(auth.authState).toMatchObject({
      status: "authenticated",
      member: {
        id: "00000000-0000-4000-8000-000000000001",
        nickname: "도토리",
        is_admin: false,
        discord_linked: false,
        notify_comment_dm: false,
        notify_comment_participant_dm: false,
        avatar_url: null,
      },
    });
  });

  it("D2 가상 멤버는 실제 이메일이 아니다", () => {
    expect(readAuth().authState).toMatchObject({
      member: { email: expect.stringMatching(/\.invalid$/) as unknown },
    });
  });

  it("D2 데모가 아닐 때 useAuth는 실제 로그인 훅 그대로다", () => {
    expect(useAuth).not.toBe(useDemoAuth);
  });

  it("D2 로그인·로그아웃은 네트워크 없이 끝난다", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const auth = readAuth();
    await auth.signInWithGoogle();
    await auth.signOut();
    await auth.signInAsLocalSeed("x@checkin.local");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
