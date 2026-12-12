import { useState } from "react";
import { DEMO_MEMBERS } from "../demo/members";
import type { AuthApi, Member } from "./useAuth";

export const DEMO_MEMBER = {
  ...DEMO_MEMBERS[0],
  email: "demo@checkin.invalid",
  is_admin: false,
  discord_linked: false,
  notify_comment_dm: false,
  notify_comment_participant_dm: false,
} satisfies Member;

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
