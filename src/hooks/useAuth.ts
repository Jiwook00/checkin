import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { IS_DEMO } from "../lib/demo/mode";
import { IS_LOCAL_SUPABASE, LOCAL_SEED_PASSWORD } from "../lib/local-dev";
import { useDemoAuth } from "./useDemoAuth";

const OAUTH_RETURN_URL = "checkin.oauthReturnUrl";

export function takeOAuthReturnPath(): string | null {
  const saved = sessionStorage.getItem(OAUTH_RETURN_URL);
  sessionStorage.removeItem(OAUTH_RETURN_URL);
  if (!saved || !URL.canParse(saved)) return null;
  const url = new URL(saved);
  return url.origin === window.location.origin && !url.pathname.startsWith("//")
    ? url.pathname + url.search + url.hash
    : null;
}

export interface Member {
  id: string;
  email: string;
  nickname: string;
  avatar_url: string | null;
  // 관리자 화면 접근 여부. 서버(RLS·Edge Function)도 is_checkin_admin()으로 따로 막는다
  is_admin: boolean;
  // 디스코드 계정이 연결됐는지 (#102, 관리자가 SQL로 넣는다). id 값 자체는 앱에서 쓰지 않는다
  discord_linked: boolean;
  // 내 글에 달린 댓글을 디스코드 DM으로 받을지 (#105)
  notify_comment_dm: boolean;
  notify_comment_participant_dm: boolean;
}

type AuthState =
  | { status: "loading"; sessionUserId?: string }
  | { status: "unauthenticated"; error?: string }
  | { status: "authenticated"; member: Member; error?: string };

export type AuthApi = ReturnType<typeof useLiveAuth>;

function useLiveAuth() {
  const [authState, setAuthState] = useState<AuthState>({ status: "loading" });

  const signInWithGoogle = async () => {
    try {
      // 운영에 등록된 콜백은 사이트 루트이고, 방문했던 주소는 같은 탭에서 복원한다.
      sessionStorage.setItem(OAUTH_RETURN_URL, window.location.href);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch {
      sessionStorage.removeItem(OAUTH_RETURN_URL);
      setAuthState({
        status: "unauthenticated",
        error: "Google 로그인을 시작하지 못했어요. 다시 시도해 주세요.",
      });
    }
  };

  // 로컬 Supabase 전용: 시드 계정으로 로그인한다. 그 뒤 흐름(화이트리스트 확인·프로필 준비)은 Google과 같다
  const signInAsLocalSeed = async (email: string) => {
    if (!IS_LOCAL_SUPABASE) return;
    sessionStorage.removeItem(OAUTH_RETURN_URL);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: LOCAL_SEED_PASSWORD,
    });
    if (error) {
      setAuthState({
        status: "unauthenticated",
        error:
          "로컬 계정으로 로그인하지 못했습니다. supabase db reset으로 시드를 다시 넣어 보세요.",
      });
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch {
      setAuthState((prev) =>
        prev.status === "authenticated"
          ? { ...prev, error: "로그아웃하지 못했어요. 다시 시도해 주세요." }
          : prev,
      );
    }
  };

  useEffect(() => {
    let current:
      | { id: string; email?: string; controller: AbortController }
      | undefined;
    let disposed = false;

    const verifyMember = async (signal: AbortSignal) => {
      if (signal.aborted) return;
      const { data, error } = await supabase
        .rpc("checkin_me")
        .abortSignal(signal)
        .overrideTypes<Member[], { merge: false }>();
      if (signal.aborted) return;

      const member = Array.isArray(data) ? data[0] : undefined;
      if (error || !member) {
        setAuthState({
          status: "unauthenticated",
          error: error
            ? "접근 권한을 확인하지 못했어요. 다시 로그인해 주세요."
            : "접근 권한이 없는 계정입니다.",
        });
        await supabase.auth.signOut();
        return;
      }

      setAuthState({ status: "authenticated", member });
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (disposed) return;
      const user = session?.user;
      if (!user) {
        current?.controller.abort();
        current = undefined;
        setAuthState((prev) =>
          prev.status === "unauthenticated"
            ? prev
            : { status: "unauthenticated" },
        );
        return;
      }
      if (current?.id === user.id && current.email === user.email) return;

      current?.controller.abort();
      const controller = new AbortController();
      current = { id: user.id, email: user.email, controller };
      setAuthState({ status: "loading", sessionUserId: user.id });
      // Supabase 호출은 Auth 콜백이 끝난 뒤에 시작한다.
      setTimeout(() => void verifyMember(controller.signal), 0);
    });

    return () => {
      disposed = true;
      current?.controller.abort();
      subscription.unsubscribe();
    };
  }, []);

  const updateMember = (updates: Partial<Member>) => {
    setAuthState((prev) =>
      prev.status === "authenticated"
        ? { ...prev, member: { ...prev.member, ...updates } }
        : prev,
    );
  };

  const sessionUserId =
    authState.status === "authenticated"
      ? authState.member.id
      : authState.status === "loading"
        ? authState.sessionUserId
        : undefined;

  return {
    authState,
    sessionUserId,
    signInWithGoogle,
    signInAsLocalSeed,
    signOut,
    updateMember,
  };
}

// 모듈 상수라 렌더마다 같은 훅이 불린다. 둘러보기에서는 Supabase를 구독하지 않는다
export const useAuth = IS_DEMO ? useDemoAuth : useLiveAuth;
