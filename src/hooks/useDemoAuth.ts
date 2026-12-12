import { useState } from "react";
import type { AuthApi, Member } from "./useAuth";

// 둘러보기의 가상 멤버 (#292). 실제 이메일이 아니고 관리자도 아니다
export const DEMO_MEMBER: Member = {
  id: "demo",
  email: "demo@checkin.invalid",
  nickname: "둘러보는 사람",
  avatar_url: null,
  is_admin: false,
  discord_linked: false,
  notify_comment_dm: false,
  notify_comment_participant_dm: false,
};

// useLiveAuth와 같은 모양을 돌려주되 Supabase를 구독하거나 부르지 않는다
export function useDemoAuth(): AuthApi {
  const [member, setMember] = useState<Member>(DEMO_MEMBER);

  return {
    authState: { status: "authenticated" as const, member },
    sessionUserId: member.id,
    signInWithGoogle: async () => {},
    signInAsLocalSeed: async () => {},
    signOut: async () => {},
    updateMember: (updates: Partial<Member>) =>
      setMember((prev) => ({ ...prev, ...updates })),
  };
}
