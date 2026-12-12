import type { AvatarConfig } from "../types";

interface DemoMember {
  id: string;
  nickname: string;
  avatar_url: null;
  avatar: AvatarConfig;
}

// 회고 글·댓글·투표가 같은 멤버 ID를 참조한다.
export const DEMO_MEMBERS = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    nickname: "도토리",
    avatar_url: null,
    avatar: {
      color: "orange",
      shape: "bean",
      eyes: "dots",
      nose: "dot",
      mouth: "smile",
      extra: "sprout",
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    nickname: "새벽코더",
    avatar_url: null,
    avatar: {
      color: "navy",
      shape: "square",
      eyes: "closed",
      nose: "none",
      mouth: "swoosh",
      extra: "zzz",
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    nickname: "민트",
    avatar_url: null,
    avatar: {
      color: "teal",
      shape: "drop",
      eyes: "sparkle",
      nose: "dot",
      mouth: "grin",
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    nickname: "구름",
    avatar_url: null,
    avatar: {
      color: "cream",
      shape: "cloud",
      eyes: "happy",
      nose: "none",
      mouth: "arc",
      cheeks: "blush",
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    nickname: "라떼",
    avatar_url: null,
    avatar: {
      color: "coffee",
      shape: "round",
      eyes: "bigdot",
      nose: "none",
      mouth: "curl",
      extra: "glasses",
    },
  },
] as const satisfies readonly DemoMember[];
